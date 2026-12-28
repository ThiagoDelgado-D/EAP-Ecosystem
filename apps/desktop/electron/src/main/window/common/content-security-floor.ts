const CONTENT_SECURITY_POLICY_HEADER = "content-security-policy";

export const CONTENT_SECURITY_FLOOR =
  "script-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'";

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
