import { describe, expect, test } from "vitest";
import { faker } from "@faker-js/faker";
import { oembedEndpointFor, oembedMetadataFrom } from "./oembed-metadata.js";

describe("oembedEndpointFor", () => {
  test.each([
    ["youtube.com", "https://www.youtube.com/oembed"],
    ["www.youtube.com", "https://www.youtube.com/oembed"],
    ["youtu.be", "https://www.youtube.com/oembed"],
    ["vimeo.com", "https://vimeo.com/api/oembed.json"],
  ])("points a %s link at its provider", (host, providerEndpoint) => {
    const videoUrl = `https://${host}/${faker.string.alphanumeric(11)}`;

    const endpoint = oembedEndpointFor(videoUrl);

    expect(endpoint).toBe(
      `${providerEndpoint}?url=${encodeURIComponent(videoUrl)}&format=json`,
    );
  });

  test("has no endpoint for a host without a provider", () => {
    expect(oembedEndpointFor(faker.internet.url())).toBeNull();
  });

  test("has no endpoint for a string that is not a URL", () => {
    expect(oembedEndpointFor(faker.lorem.words(2))).toBeNull();
  });
});

describe("oembedMetadataFrom", () => {
  test("maps a video answer to its metadata", () => {
    const videoAnswer = {
      type: "video",
      title: faker.lorem.sentence(),
      thumbnail_url: faker.image.url(),
      author_name: faker.person.fullName(),
      provider_name: faker.company.name(),
    };

    const metadata = oembedMetadataFrom(JSON.stringify(videoAnswer));

    expect(metadata).toEqual({
      title: videoAnswer.title,
      imageUrl: videoAnswer.thumbnail_url,
      author: videoAnswer.author_name,
      siteName: videoAnswer.provider_name,
      resourceTypeCode: "video",
    });
  });

  test("leaves out fields that are not text", () => {
    const answerWithNumbers = {
      type: "rich",
      title: faker.number.int(),
      author_name: faker.number.int(),
    };

    const metadata = oembedMetadataFrom(JSON.stringify(answerWithNumbers));

    expect(metadata).toMatchObject({
      title: undefined,
      author: undefined,
      resourceTypeCode: "article",
    });
  });

  test("has no metadata for a body cut short", () => {
    const truncatedAnswer = JSON.stringify({ title: faker.lorem.sentence() }).slice(0, -2);

    expect(oembedMetadataFrom(truncatedAnswer)).toBeNull();
  });
});
