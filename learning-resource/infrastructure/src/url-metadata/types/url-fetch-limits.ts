export interface UrlFetchLimits {
  acceptedContentTypes: readonly string[];
  maxBodyBytes: number;
  maxRedirects: number;
  timeoutMs: number;
}
