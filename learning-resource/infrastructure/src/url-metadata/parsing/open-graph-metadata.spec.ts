import { describe, expect, test } from "vitest";
import { faker } from "@faker-js/faker";
import { openGraphMetadataFrom } from "./open-graph-metadata.js";

describe("openGraphMetadataFrom", () => {
  test("reads the Open Graph tags of an article", () => {
    const articleTitle = faker.lorem.sentence();
    const articleDescription = faker.lorem.paragraph();
    const coverImage = faker.image.url();
    const html = `<head>
      <meta property="og:title" content="${articleTitle}">
      <meta property="og:description" content="${articleDescription}">
      <meta property="og:image" content="${coverImage}">
    </head>`;

    const metadata = openGraphMetadataFrom(faker.internet.url(), html);

    expect(metadata).toMatchObject({
      title: articleTitle,
      description: articleDescription,
      imageUrl: coverImage,
      resourceTypeCode: "article",
    });
  });

  test("falls back to the page title and the description meta tag", () => {
    const pageTitle = faker.lorem.words(4);
    const pageDescription = faker.lorem.sentence();
    const html = `<head><title>${pageTitle}</title><meta name="description" content="${pageDescription}"></head>`;

    const metadata = openGraphMetadataFrom(faker.internet.url(), html);

    expect(metadata).toMatchObject({ title: pageTitle, description: pageDescription });
  });

  test("treats a page whose og:type is video as a video", () => {
    const html = `<meta property="og:type" content="video">`;

    const metadata = openGraphMetadataFrom(faker.internet.url(), html);

    expect(metadata.resourceTypeCode).toBe("video");
  });

  test("treats a Vimeo link as a video", () => {
    const metadata = openGraphMetadataFrom(
      `https://vimeo.com/${faker.string.numeric(9)}`,
      `<title>${faker.lorem.words(3)}</title>`,
    );

    expect(metadata.resourceTypeCode).toBe("video");
  });
});
