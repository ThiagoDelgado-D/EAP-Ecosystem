import { isIP } from "node:net";
import {
  UrlFetchRefusalReason,
  UrlFetchRefusedError,
} from "../errors/index.js";
import type { ResolvedAddress, UrlFetchNetwork } from "../types/index.js";

const bareHostname = (target: URL): string =>
  target.hostname.startsWith("[")
    ? target.hostname.slice(1, -1)
    : target.hostname;

const resolveHost = async (
  hostname: string,
  network: UrlFetchNetwork,
): Promise<ResolvedAddress[] | UrlFetchRefusedError> => {
  try {
    return await network.resolveHost(hostname);
  } catch {
    return new UrlFetchRefusedError(UrlFetchRefusalReason.UNRESOLVED_HOST);
  }
};

export const resolveCheckedAddresses = async (
  target: URL,
  network: UrlFetchNetwork,
): Promise<ResolvedAddress[] | UrlFetchRefusedError> => {
  const hostname = bareHostname(target);
  const literalFamily = isIP(hostname);
  const addresses =
    literalFamily === 0
      ? await resolveHost(hostname, network)
      : [{ address: hostname, family: literalFamily }];
  if (addresses instanceof UrlFetchRefusedError) return addresses;
  if (addresses.length === 0) {
    return new UrlFetchRefusedError(UrlFetchRefusalReason.UNRESOLVED_HOST);
  }
  if (addresses.some(({ address }) => network.isBlockedAddress(address))) {
    return new UrlFetchRefusedError(UrlFetchRefusalReason.BLOCKED_ADDRESS);
  }
  return addresses;
};
