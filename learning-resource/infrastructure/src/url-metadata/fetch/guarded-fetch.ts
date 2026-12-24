import {
  UrlFetchRefusalReason,
  UrlFetchRefusedError,
} from "../errors/index.js";
import type {
  FetchedPage,
  UrlFetchLimits,
  UrlFetchNetwork,
} from "../types/index.js";
import { parseTarget } from "./parse-target.js";
import { pinnedRequest } from "./pinned-request.js";
import { resolveCheckedAddresses } from "./resolve-checked-addresses.js";
import { SYSTEM_NETWORK } from "./system-network.js";

export const guardedFetch = async (
  url: string,
  limits: UrlFetchLimits,
  network: UrlFetchNetwork = SYSTEM_NETWORK,
): Promise<FetchedPage | UrlFetchRefusedError> => {
  const signal = AbortSignal.timeout(limits.timeoutMs);
  let target = parseTarget(url);
  for (let hop = 0; hop <= limits.maxRedirects; hop++) {
    if (target instanceof UrlFetchRefusedError) return target;
    const addresses = await resolveCheckedAddresses(target, network, signal);
    if (addresses instanceof UrlFetchRefusedError) return addresses;
    const response = await pinnedRequest(target, addresses, limits, signal);
    if (response instanceof UrlFetchRefusedError) return response;
    if (response.kind === "page") return response.page;
    target = parseTarget(response.location, target);
  }
  return new UrlFetchRefusedError(UrlFetchRefusalReason.TOO_MANY_REDIRECTS);
};
