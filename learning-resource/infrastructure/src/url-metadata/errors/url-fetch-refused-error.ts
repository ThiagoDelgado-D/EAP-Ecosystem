import { BaseError } from "domain-lib";

export const UrlFetchRefusalReason = {
  INVALID_URL: "INVALID_URL",
  UNSUPPORTED_SCHEME: "UNSUPPORTED_SCHEME",
  UNRESOLVED_HOST: "UNRESOLVED_HOST",
  BLOCKED_ADDRESS: "BLOCKED_ADDRESS",
  TOO_MANY_REDIRECTS: "TOO_MANY_REDIRECTS",
  UNEXPECTED_STATUS: "UNEXPECTED_STATUS",
  UNSUPPORTED_CONTENT_TYPE: "UNSUPPORTED_CONTENT_TYPE",
  TIMED_OUT: "TIMED_OUT",
  CONNECTION_FAILED: "CONNECTION_FAILED",
} as const;

export type UrlFetchRefusalReason =
  (typeof UrlFetchRefusalReason)[keyof typeof UrlFetchRefusalReason];

export class UrlFetchRefusedError extends BaseError<
  "URL_FETCH_REFUSED_ERROR",
  { reason: UrlFetchRefusalReason }
> {
  constructor(reason: UrlFetchRefusalReason) {
    super("URL_FETCH_REFUSED_ERROR", 422, { reason });
  }
}
