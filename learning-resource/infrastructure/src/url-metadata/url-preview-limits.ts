import type { UrlFetchLimits } from "./types/index.js";

const MAX_BODY_BYTES = 1024 * 1024;
const MAX_REDIRECTS = 3;
const TIMEOUT_MS = 5000;

export const PAGE_LIMITS: UrlFetchLimits = {
  acceptedContentTypes: ["text/html", "application/xhtml+xml"],
  maxBodyBytes: MAX_BODY_BYTES,
  maxRedirects: MAX_REDIRECTS,
  timeoutMs: TIMEOUT_MS,
};

export const OEMBED_LIMITS: UrlFetchLimits = {
  acceptedContentTypes: ["application/json"],
  maxBodyBytes: MAX_BODY_BYTES,
  maxRedirects: MAX_REDIRECTS,
  timeoutMs: TIMEOUT_MS,
};
