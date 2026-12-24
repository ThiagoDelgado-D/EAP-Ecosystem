import {
  UrlFetchRefusalReason,
  UrlFetchRefusedError,
} from "../errors/index.js";

const ALLOWED_PROTOCOLS = new Set(["http:", "https:"]);

export const parseTarget = (
  url: string,
  base?: URL,
): URL | UrlFetchRefusedError => {
  const target = URL.parse(url, base);
  if (!target) return new UrlFetchRefusedError(UrlFetchRefusalReason.INVALID_URL);
  if (!ALLOWED_PROTOCOLS.has(target.protocol)) {
    return new UrlFetchRefusedError(UrlFetchRefusalReason.UNSUPPORTED_SCHEME);
  }
  return target;
};
