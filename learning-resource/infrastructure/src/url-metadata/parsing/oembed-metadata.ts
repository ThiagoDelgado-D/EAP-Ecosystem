import type { UrlMetadata } from "@learning-resource/application";

const OEMBED_PROVIDERS: Record<string, string> = {
  "youtube.com": "https://www.youtube.com/oembed",
  "youtu.be": "https://www.youtube.com/oembed",
  "vimeo.com": "https://vimeo.com/api/oembed.json",
};

const stringField = (
  data: Record<string, unknown>,
  field: string,
): string | undefined =>
  typeof data[field] === "string" ? data[field] : undefined;

export const oembedEndpointFor = (url: string): string | null => {
  const hostname = URL.parse(url)?.hostname.replace(/^www\./, "");
  const endpoint = hostname ? OEMBED_PROVIDERS[hostname] : undefined;
  if (!endpoint) return null;
  return `${endpoint}?url=${encodeURIComponent(url)}&format=json`;
};

export const oembedMetadataFrom = (json: string): UrlMetadata | null => {
  let data: Record<string, unknown>;
  try {
    data = JSON.parse(json) as Record<string, unknown>;
  } catch {
    return null;
  }

  return {
    title: stringField(data, "title"),
    imageUrl: stringField(data, "thumbnail_url"),
    author: stringField(data, "author_name"),
    siteName: stringField(data, "provider_name"),
    resourceTypeCode: data["type"] === "video" ? "video" : "article",
  };
};
