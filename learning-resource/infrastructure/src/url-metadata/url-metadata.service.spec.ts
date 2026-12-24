import { afterEach, describe, expect, test } from "vitest";
import { faker } from "@faker-js/faker";
import { UrlMetadataService } from "./url-metadata.service.js";
import {
  BLOCKED_ADDRESS_FAMILIES,
  generateLoopbackIPv4,
} from "../mocks/address-factories.js";
import {
  networkReaching,
  startTestPageServer,
  type TestPageServer,
} from "../mocks/test-page-server.js";

const openGraphPage = (meta: Record<string, string>) =>
  `<html><head>${Object.entries(meta)
    .map(([property, content]) => `<meta property="${property}" content="${content}">`)
    .join("")}</head><body></body></html>`;

describe("UrlMetadataService", () => {
  let server: TestPageServer | undefined;

  afterEach(async () => {
    await server?.close();
    server = undefined;
  });

  test("reads Open Graph metadata from a reachable page", async () => {
    const articleTitle = faker.lorem.sentence();
    const articleDescription = faker.lorem.paragraph();
    const siteName = faker.company.name();
    server = await startTestPageServer((_request, response) => {
      response.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      response.end(
        openGraphPage({
          "og:title": articleTitle,
          "og:description": articleDescription,
          "og:site_name": siteName,
        }),
      );
    });
    const { network } = networkReaching(server);
    const service = new UrlMetadataService(network);

    const metadata = await service.extract(
      `http://${faker.internet.domainName()}:${server.port}/${faker.lorem.slug()}`,
    );

    expect(metadata).toMatchObject({
      title: articleTitle,
      description: articleDescription,
      siteName,
      resourceTypeCode: "article",
    });
  });

  test.each(BLOCKED_ADDRESS_FAMILIES)(
    "returns no metadata for a link to an %s address",
    async (_family, generate) => {
      const literalHost = generate();
      const host = literalHost.includes(":") ? `[${literalHost}]` : literalHost;
      const service = new UrlMetadataService();

      const metadata = await service.extract(`http://${host}/`);

      expect(metadata).toEqual({});
    },
  );

  test("returns no metadata when the page redirects to a loopback address", async () => {
    server = await startTestPageServer((_request, response) => {
      response.writeHead(302, { Location: `http://${generateLoopbackIPv4()}/` });
      response.end();
    });
    const { network } = networkReaching(server);
    const service = new UrlMetadataService(network);

    const metadata = await service.extract(
      `http://${faker.internet.domainName()}:${server.port}/`,
    );

    expect(metadata).toEqual({});
  });

  test("returns no metadata for a link that is not a web page", async () => {
    server = await startTestPageServer((_request, response) => {
      response.writeHead(200, { "Content-Type": "application/zip" });
      response.end(openGraphPage({ "og:title": faker.lorem.sentence() }));
    });
    const { network } = networkReaching(server);
    const service = new UrlMetadataService(network);

    const metadata = await service.extract(
      `http://${faker.internet.domainName()}:${server.port}/${faker.system.commonFileName("zip")}`,
    );

    expect(metadata).toEqual({});
  });
});
