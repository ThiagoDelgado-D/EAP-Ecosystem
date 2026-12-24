import { UrlFetchRefusedError } from "../errors/index.js";
import type { FetchedPage, UrlFetchNetwork } from "../types/index.js";
import { parseTarget } from "./parse-target.js";
import { pinnedRequest } from "./pinned-request.js";
import { resolveCheckedAddresses } from "./resolve-checked-addresses.js";
import { SYSTEM_NETWORK } from "./system-network.js";

export const guardedFetch = async (
  url: string,
  network: UrlFetchNetwork = SYSTEM_NETWORK,
): Promise<FetchedPage | UrlFetchRefusedError> => {
  const target = parseTarget(url);
  if (target instanceof UrlFetchRefusedError) return target;
  const addresses = await resolveCheckedAddresses(target, network);
  if (addresses instanceof UrlFetchRefusedError) return addresses;
  return pinnedRequest(target, addresses);
};
