export interface ResolvedAddress {
  address: string;
  family: number;
}

export interface UrlFetchNetwork {
  resolveHost: (hostname: string) => Promise<ResolvedAddress[]>;
  isBlockedAddress: (address: string) => boolean;
}
