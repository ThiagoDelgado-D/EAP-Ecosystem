import { lookup } from "node:dns/promises";
import type { UrlFetchNetwork } from "../types/index.js";
import { isBlockedAddress } from "./blocked-address.js";

export const SYSTEM_NETWORK: UrlFetchNetwork = {
  resolveHost: (hostname) => lookup(hostname, { all: true }),
  isBlockedAddress,
};
