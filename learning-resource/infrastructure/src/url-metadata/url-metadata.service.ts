import type {
  IUrlMetadataService,
  UrlMetadata,
} from "@learning-resource/application";
import {
  oembedEndpointFor,
  oembedMetadataFrom,
  openGraphMetadataFrom,
} from "./parsing/index.js";

const FETCH_TIMEOUT_MS = 5000;

export class UrlMetadataService implements IUrlMetadataService {
  async extract(url: string): Promise<UrlMetadata> {
    const oembedResult = await this.tryOEmbed(url);
    if (oembedResult) return oembedResult;

    const ogResult = await this.tryOpenGraph(url);
    if (ogResult) return ogResult;

    return {};
  }

  private isPrivateUrl(url: string): boolean {
    try {
      const hostname = new URL(url).hostname;
      return (
        hostname === "localhost" ||
        hostname === "127.0.0.1" ||
        hostname.startsWith("192.168.") ||
        hostname.startsWith("10.") ||
        hostname.startsWith("172.16.") ||
        hostname === "0.0.0.0" ||
        hostname.endsWith(".local")
      );
    } catch {
      return true;
    }
  }

  private async tryOEmbed(url: string): Promise<UrlMetadata | null> {
    if (this.isPrivateUrl(url)) return null;
    const endpoint = oembedEndpointFor(url);
    if (!endpoint) return null;
    try {
      const response = await fetch(endpoint, {
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      });
      if (!response.ok) return null;

      return oembedMetadataFrom(await response.text());
    } catch {
      return null;
    }
  }

  private async tryOpenGraph(url: string): Promise<UrlMetadata | null> {
    if (this.isPrivateUrl(url)) return null;
    try {
      const response = await fetch(url, {
        headers: { "User-Agent": "EAP-Ecosystem/1.0 (metadata-fetcher)" },
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      });
      if (!response.ok) return null;

      return openGraphMetadataFrom(url, await response.text());
    } catch {
      return null;
    }
  }
}
