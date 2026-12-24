import type {
  IUrlMetadataService,
  UrlMetadata,
} from "@learning-resource/application";
import { UrlFetchRefusedError } from "./errors/index.js";
import { guardedFetch, SYSTEM_NETWORK } from "./fetch/index.js";
import {
  oembedEndpointFor,
  oembedMetadataFrom,
  openGraphMetadataFrom,
} from "./parsing/index.js";
import type { UrlFetchNetwork } from "./types/index.js";
import { OEMBED_LIMITS, PAGE_LIMITS } from "./url-preview-limits.js";

export class UrlMetadataService implements IUrlMetadataService {
  constructor(private readonly network: UrlFetchNetwork = SYSTEM_NETWORK) {}

  async extract(url: string): Promise<UrlMetadata> {
    const oembedResult = await this.tryOEmbed(url);
    if (oembedResult) return oembedResult;

    const ogResult = await this.tryOpenGraph(url);
    if (ogResult) return ogResult;

    return {};
  }

  private async tryOEmbed(url: string): Promise<UrlMetadata | null> {
    const endpoint = oembedEndpointFor(url);
    if (!endpoint) return null;

    const page = await guardedFetch(endpoint, OEMBED_LIMITS, this.network);
    if (page instanceof UrlFetchRefusedError) return null;

    return oembedMetadataFrom(page.body);
  }

  private async tryOpenGraph(url: string): Promise<UrlMetadata | null> {
    const page = await guardedFetch(url, PAGE_LIMITS, this.network);
    if (page instanceof UrlFetchRefusedError) return null;

    return openGraphMetadataFrom(url, page.body);
  }
}
