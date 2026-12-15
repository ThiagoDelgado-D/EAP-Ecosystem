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
