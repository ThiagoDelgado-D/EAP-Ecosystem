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

const resolveBefore = (
  hostname: string,
  network: UrlFetchNetwork,
  signal: AbortSignal,
): Promise<ResolvedAddress[] | UrlFetchRefusedError> =>
  new Promise((settle) => {
    const onAbort = () =>
      settle(new UrlFetchRefusedError(UrlFetchRefusalReason.TIMED_OUT));
    if (signal.aborted) {
      onAbort();
      return;
    }
    signal.addEventListener("abort", onAbort, { once: true });
    network
      .resolveHost(hostname)
      .then(
        (addresses) => settle(addresses),
        () =>
          settle(new UrlFetchRefusedError(UrlFetchRefusalReason.UNRESOLVED_HOST)),
      )
      .finally(() => signal.removeEventListener("abort", onAbort));
  });

export const resolveCheckedAddresses = async (
  target: URL,
  network: UrlFetchNetwork,
  signal: AbortSignal,
): Promise<ResolvedAddress[] | UrlFetchRefusedError> => {
  const hostname = bareHostname(target);
  const literalFamily = isIP(hostname);
  const addresses =
    literalFamily === 0
      ? await resolveBefore(hostname, network, signal)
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
