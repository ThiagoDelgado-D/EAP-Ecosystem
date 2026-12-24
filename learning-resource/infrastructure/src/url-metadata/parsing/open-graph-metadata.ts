import * as cheerio from "cheerio";
import type { UrlMetadata } from "@learning-resource/application";

const VIDEO_HOSTS = ["youtube.com", "youtu.be", "vimeo.com"];

const inferResourceTypeCode = (url: string, ogType?: string): string =>
  ogType === "video" || VIDEO_HOSTS.some((host) => url.includes(host))
    ? "video"
    : "article";

export const openGraphMetadataFrom = (url: string, html: string): UrlMetadata => {
  const $ = cheerio.load(html);

  const getMeta = (property: string): string | undefined =>
    $(`meta[property="${property}"]`).attr("content") ??
    $(`meta[name="${property}"]`).attr("content");

  return {
    title: getMeta("og:title") ?? $("title").text() ?? undefined,
    description: getMeta("og:description") ?? getMeta("description"),
    imageUrl: getMeta("og:image"),
    siteName: getMeta("og:site_name"),
    resourceTypeCode: inferResourceTypeCode(url, getMeta("og:type")),
  };
};
