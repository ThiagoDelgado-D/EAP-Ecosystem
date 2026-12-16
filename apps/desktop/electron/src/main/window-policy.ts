const EXTERNAL_LINK_PROTOCOLS = new Set(["https:", "http:", "mailto:"]);
const GRANTED_PERMISSIONS = new Set(["media", "clipboard-sanitized-write"]);
const MICROPHONE = "audio";
const CONTENT_SECURITY_POLICY_HEADER = "content-security-policy";

export const CONTENT_SECURITY_FLOOR =
  "script-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'";

const parse = (url: string): URL | undefined => {
  try {
    return new URL(url);
  } catch {
    return undefined;
  }
};

export const isAppUrl = (url: string, appOrigin: string): boolean =>
  parse(url)?.origin === appOrigin;

const LOOPBACK_HOSTNAMES = new Set(["localhost", "0.0.0.0", "[::1]"]);
const IPV4_LOOPBACK = /^127\.\d+\.\d+\.\d+$/;
const IPV4_MAPPED_LOOPBACK = /^\[::ffff:7f[0-9a-f]{2}:[0-9a-f]{1,4}\]$/;

const isLoopbackHostname = (hostname: string): boolean =>
  LOOPBACK_HOSTNAMES.has(hostname) ||
  hostname.endsWith(".localhost") ||
  IPV4_LOOPBACK.test(hostname) ||
  IPV4_MAPPED_LOOPBACK.test(hostname);

export const isForeignLoopback = (url: string, appOrigin: string): boolean => {
  const parsed = parse(url);
  if (!parsed) return false;
  if (!isLoopbackHostname(parsed.hostname)) return false;
  return parsed.origin !== appOrigin;
};

export const externalLink = (
  url: string,
  appOrigin: string,
): string | undefined => {
  const parsed = parse(url);
  if (!parsed) return undefined;
  if (!EXTERNAL_LINK_PROTOCOLS.has(parsed.protocol)) return undefined;
  if (parsed.origin === appOrigin) return undefined;
  return parsed.href;
};

export interface PermissionAsk {
  permission: string;
  requestingUrl: string;
  mediaTypes?: readonly string[];
}

export const isPermissionGranted = (
  { permission, requestingUrl, mediaTypes = [] }: PermissionAsk,
  appOrigin: string,
): boolean => {
  if (!GRANTED_PERMISSIONS.has(permission)) return false;
  if (!isAppUrl(requestingUrl, appOrigin)) return false;
  if (permission !== "media") return true;
  return mediaTypes.every((mediaType) => mediaType === MICROPHONE);
};

export const withContentSecurityFloor = (
  responseHeaders: Record<string, string[]>,
): Record<string, string[]> => {
  const policyHeader =
    Object.keys(responseHeaders).find(
      (name) => name.toLowerCase() === CONTENT_SECURITY_POLICY_HEADER,
    ) ?? CONTENT_SECURITY_POLICY_HEADER;
  return {
    ...responseHeaders,
    [policyHeader]: [...(responseHeaders[policyHeader] ?? []), CONTENT_SECURITY_FLOOR],
  };
};
