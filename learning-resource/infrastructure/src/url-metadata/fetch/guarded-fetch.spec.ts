import { afterEach, describe, expect, test } from "vitest";
import { faker } from "@faker-js/faker";
import type { ServerResponse } from "node:http";
import {
  UrlFetchRefusalReason,
  UrlFetchRefusedError,
} from "../errors/index.js";
import type { UrlFetchNetwork } from "../types/index.js";
import { guardedFetch } from "./guarded-fetch.js";
import { isBlockedAddress } from "./blocked-address.js";
import {
  BLOCKED_ADDRESS_FAMILIES,
  generatePrivateIPv4,
  generatePublicIPv4,
} from "../../mocks/address-factories.js";
import {
  networkReaching,
  startTestPageServer,
  type TestPageServer,
} from "../../mocks/test-page-server.js";

const sendHtml = (response: ServerResponse, html: string) => {
  response.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
  response.end(html);
};

const expectRefusal = (
  result: Awaited<ReturnType<typeof guardedFetch>>,
  reason: UrlFetchRefusalReason,
) => {
  expect(result).toBeInstanceOf(UrlFetchRefusedError);
  if (!(result instanceof UrlFetchRefusedError)) return;
  expect(result.name).toBe(new UrlFetchRefusedError(reason).name);
  expect(result.context.reason).toBe(reason);
};

const unreachableNetwork = (addresses: string[]): UrlFetchNetwork => ({
  resolveHost: () =>
    Promise.resolve(addresses.map((address) => ({ address, family: 0 }))),
  isBlockedAddress,
});

describe("guardedFetch", () => {
  let server: TestPageServer | undefined;

  afterEach(async () => {
    await server?.close();
    server = undefined;
  });

  describe("refused targets", () => {
    test.each(BLOCKED_ADDRESS_FAMILIES)(
      "refuses an %s address written in the URL",
      async (_family, generate) => {
        const literalHost = generate();
        const host = literalHost.includes(":") ? `[${literalHost}]` : literalHost;

        const result = await guardedFetch(
          `http://${host}/${faker.system.fileName()}`,
          unreachableNetwork([]),
        );

        expectRefusal(result, UrlFetchRefusalReason.BLOCKED_ADDRESS);
      },
    );

    test.each(BLOCKED_ADDRESS_FAMILIES)(
      "refuses a hostname that resolves to an %s address",
      async (_family, generate) => {
        const result = await guardedFetch(
          `https://${faker.internet.domainName()}/`,
          unreachableNetwork([generate()]),
        );

        expectRefusal(result, UrlFetchRefusalReason.BLOCKED_ADDRESS);
      },
    );

    test("refuses a hostname when any of its addresses is blocked", async () => {
      const result = await guardedFetch(
        `https://${faker.internet.domainName()}/`,
        unreachableNetwork([generatePublicIPv4(), generatePrivateIPv4()]),
      );

      expectRefusal(result, UrlFetchRefusalReason.BLOCKED_ADDRESS);
    });

    test("refuses a hostname that does not resolve", async () => {
      const failingNetwork: UrlFetchNetwork = {
        resolveHost: () => Promise.reject(new Error(faker.lorem.word())),
        isBlockedAddress,
      };

      const result = await guardedFetch(
        `https://${faker.internet.domainName()}/`,
        failingNetwork,
      );

      expectRefusal(result, UrlFetchRefusalReason.UNRESOLVED_HOST);
    });

    test.each([
      ["file", () => `file:///${faker.system.filePath()}`],
      ["ftp", () => `ftp://${faker.internet.domainName()}/`],
      ["data", () => `data:text/html,${faker.lorem.word()}`],
      ["javascript", () => `javascript:${faker.lorem.word()}()`],
    ])("refuses the %s scheme", async (_scheme, generateUrl) => {
      const result = await guardedFetch(
        generateUrl(),
        unreachableNetwork([generatePublicIPv4()]),
      );

      expectRefusal(result, UrlFetchRefusalReason.UNSUPPORTED_SCHEME);
    });

    test("refuses a string that is not a URL", async () => {
      const result = await guardedFetch(
        faker.lorem.words(3),
        unreachableNetwork([generatePublicIPv4()]),
      );

      expectRefusal(result, UrlFetchRefusalReason.INVALID_URL);
    });
  });

  describe("connecting to the checked address", () => {
    test("reaches the address it checked without resolving the host again", async () => {
      const pageTitle = faker.lorem.sentence();
      server = await startTestPageServer((_request, response) =>
        sendHtml(response, `<title>${pageTitle}</title>`),
      );
      const { network, resolveHost } = networkReaching(server);
      const previewedHost = faker.internet.domainName();

      const result = await guardedFetch(
        `http://${previewedHost}:${server.port}/`,
        network,
      );

      expect(result).not.toBeInstanceOf(UrlFetchRefusedError);
      if (result instanceof UrlFetchRefusedError) throw result;
      expect(result.body).toContain(pageTitle);
      expect(resolveHost).toHaveBeenCalledTimes(1);
      expect(resolveHost).toHaveBeenCalledWith(previewedHost);
    });

    test("sends the previewed hostname in the Host header", async () => {
      let receivedHost: string | undefined;
      server = await startTestPageServer((request, response) => {
        receivedHost = request.headers.host;
        sendHtml(response, faker.lorem.paragraph());
      });
      const { network } = networkReaching(server);
      const previewedHost = faker.internet.domainName();

      await guardedFetch(
        `http://${previewedHost}:${server.port}/`,
        network,
      );

      expect(receivedHost).toBe(`${previewedHost}:${server.port}`);
    });
  });

  describe("response limits", () => {
    test("refuses an error status", async () => {
      server = await startTestPageServer((_request, response) => {
        response.writeHead(faker.helpers.arrayElement([404, 410, 500, 503]), {
          "Content-Type": "text/html",
        });
        response.end(faker.lorem.sentence());
      });
      const { network } = networkReaching(server);

      const result = await guardedFetch(
        `http://${faker.internet.domainName()}:${server.port}/`,
        network,
      );

      expectRefusal(result, UrlFetchRefusalReason.UNEXPECTED_STATUS);
    });
  });
});
