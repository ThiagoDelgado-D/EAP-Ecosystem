import { afterEach, describe, expect, test } from "vitest";
import { faker } from "@faker-js/faker";
import type { ServerResponse } from "node:http";
import {
  UrlFetchRefusalReason,
  UrlFetchRefusedError,
} from "../errors/index.js";
import type { UrlFetchLimits, UrlFetchNetwork } from "../types/index.js";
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

const HTML_LIMITS: UrlFetchLimits = {
  acceptedContentTypes: ["text/html"],
  maxBodyBytes: faker.number.int({ min: 512, max: 2048 }),
  maxRedirects: faker.number.int({ min: 1, max: 3 }),
  timeoutMs: 200,
};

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
          HTML_LIMITS,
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
          HTML_LIMITS,
          unreachableNetwork([generate()]),
        );

        expectRefusal(result, UrlFetchRefusalReason.BLOCKED_ADDRESS);
      },
    );

    test("refuses a hostname when any of its addresses is blocked", async () => {
      const result = await guardedFetch(
        `https://${faker.internet.domainName()}/`,
        HTML_LIMITS,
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
        HTML_LIMITS,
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
        HTML_LIMITS,
        unreachableNetwork([generatePublicIPv4()]),
      );

      expectRefusal(result, UrlFetchRefusalReason.UNSUPPORTED_SCHEME);
    });

    test("refuses a string that is not a URL", async () => {
      const result = await guardedFetch(
        faker.lorem.words(3),
        HTML_LIMITS,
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
        HTML_LIMITS,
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
        HTML_LIMITS,
        network,
      );

      expect(receivedHost).toBe(`${previewedHost}:${server.port}`);
    });
  });

  describe("redirects", () => {
    test("follows a redirect to an allowed page", async () => {
      const finalPath = `/${faker.string.alphanumeric(8)}`;
      const finalBody = faker.lorem.paragraph();
      server = await startTestPageServer((request, response) => {
        if (request.url === finalPath) return sendHtml(response, finalBody);
        response.writeHead(302, { Location: finalPath });
        response.end();
      });
      const { network } = networkReaching(server);

      const result = await guardedFetch(
        `http://${faker.internet.domainName()}:${server.port}/`,
        HTML_LIMITS,
        network,
      );

      if (result instanceof UrlFetchRefusedError) throw result;
      expect(result.body).toBe(finalBody);
      expect(new URL(result.url).pathname).toBe(finalPath);
    });

    test("refuses a redirect to a blocked address", async () => {
      server = await startTestPageServer((_request, response) => {
        response.writeHead(301, { Location: `http://${generatePrivateIPv4()}/` });
        response.end();
      });
      const { network } = networkReaching(server);

      const result = await guardedFetch(
        `http://${faker.internet.domainName()}:${server.port}/`,
        HTML_LIMITS,
        network,
      );

      expectRefusal(result, UrlFetchRefusalReason.BLOCKED_ADDRESS);
    });

    test("refuses a redirect to a hostname that resolves to a blocked address", async () => {
      const internalHost = faker.internet.domainName();
      server = await startTestPageServer((_request, response) => {
        response.writeHead(307, { Location: `https://${internalHost}/` });
        response.end();
      });
      const { network, resolveHost } = networkReaching(server, {
        [internalHost]: generatePrivateIPv4(),
      });

      const result = await guardedFetch(
        `http://${faker.internet.domainName()}:${server.port}/`,
        HTML_LIMITS,
        network,
      );

      expectRefusal(result, UrlFetchRefusalReason.BLOCKED_ADDRESS);
      expect(resolveHost).toHaveBeenLastCalledWith(internalHost);
    });

    test("refuses a redirect to an unsupported scheme", async () => {
      server = await startTestPageServer((_request, response) => {
        response.writeHead(302, { Location: `file:///${faker.system.filePath()}` });
        response.end();
      });
      const { network } = networkReaching(server);

      const result = await guardedFetch(
        `http://${faker.internet.domainName()}:${server.port}/`,
        HTML_LIMITS,
        network,
      );

      expectRefusal(result, UrlFetchRefusalReason.UNSUPPORTED_SCHEME);
    });

    test("stops after the redirect cap", async () => {
      let requestsServed = 0;
      server = await startTestPageServer((_request, response) => {
        requestsServed++;
        response.writeHead(302, { Location: `/${faker.string.alphanumeric(8)}` });
        response.end();
      });
      const { network } = networkReaching(server);

      const result = await guardedFetch(
        `http://${faker.internet.domainName()}:${server.port}/`,
        HTML_LIMITS,
        network,
      );

      expectRefusal(result, UrlFetchRefusalReason.TOO_MANY_REDIRECTS);
      expect(requestsServed).toBe(HTML_LIMITS.maxRedirects + 1);
    });
  });

  describe("response limits", () => {
    test("stops reading a body at the size cap", async () => {
      server = await startTestPageServer((_request, response) => {
        response.writeHead(200, { "Content-Type": "text/html" });
        response.end("a".repeat(HTML_LIMITS.maxBodyBytes * 4));
      });
      const { network } = networkReaching(server);

      const result = await guardedFetch(
        `http://${faker.internet.domainName()}:${server.port}/`,
        HTML_LIMITS,
        network,
      );

      if (result instanceof UrlFetchRefusedError) throw result;
      expect(Buffer.byteLength(result.body)).toBe(HTML_LIMITS.maxBodyBytes);
    });

    test.each(["application/octet-stream", "image/png", "application/pdf"])(
      "refuses a %s body",
      async (contentType) => {
        server = await startTestPageServer((_request, response) => {
          response.writeHead(200, { "Content-Type": contentType });
          response.end(faker.string.alphanumeric(64));
        });
        const { network } = networkReaching(server);

        const result = await guardedFetch(
          `http://${faker.internet.domainName()}:${server.port}/`,
          HTML_LIMITS,
          network,
        );

        expectRefusal(result, UrlFetchRefusalReason.UNSUPPORTED_CONTENT_TYPE);
      },
    );

    test("refuses a body without a content type", async () => {
      server = await startTestPageServer((_request, response) => {
        response.writeHead(200);
        response.end(faker.string.alphanumeric(64));
      });
      const { network } = networkReaching(server);

      const result = await guardedFetch(
        `http://${faker.internet.domainName()}:${server.port}/`,
        HTML_LIMITS,
        network,
      );

      expectRefusal(result, UrlFetchRefusalReason.UNSUPPORTED_CONTENT_TYPE);
    });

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
        HTML_LIMITS,
        network,
      );

      expectRefusal(result, UrlFetchRefusalReason.UNEXPECTED_STATUS);
    });
  });

  describe("timeout", () => {
    test("gives up on a server that never answers", async () => {
      server = await startTestPageServer(() => undefined);
      const { network } = networkReaching(server);

      const result = await guardedFetch(
        `http://${faker.internet.domainName()}:${server.port}/`,
        HTML_LIMITS,
        network,
      );

      expectRefusal(result, UrlFetchRefusalReason.TIMED_OUT);
    });

    test("gives up on a body that stops arriving", async () => {
      server = await startTestPageServer((_request, response) => {
        response.writeHead(200, { "Content-Type": "text/html" });
        response.write(faker.lorem.sentence());
      });
      const { network } = networkReaching(server);

      const result = await guardedFetch(
        `http://${faker.internet.domainName()}:${server.port}/`,
        HTML_LIMITS,
        network,
      );

      expectRefusal(result, UrlFetchRefusalReason.TIMED_OUT);
    });

    test("gives up on a host lookup that never finishes", async () => {
      const stalledNetwork: UrlFetchNetwork = {
        resolveHost: () => new Promise(() => undefined),
        isBlockedAddress,
      };

      const result = await guardedFetch(
        `https://${faker.internet.domainName()}/`,
        HTML_LIMITS,
        stalledNetwork,
      );

      expectRefusal(result, UrlFetchRefusalReason.TIMED_OUT);
    });
  });
});
