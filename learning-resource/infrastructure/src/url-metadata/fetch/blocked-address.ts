import { BlockList, isIPv4, isIPv6 } from "node:net";

const IPV4_BLOCKED_SUBNETS: ReadonlyArray<readonly [string, number]> = [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["224.0.0.0", 4],
  ["240.0.0.0", 4],
];

const IPV6_BLOCKED_SUBNETS: ReadonlyArray<readonly [string, number]> = [
  ["::", 128],
  ["::1", 128],
  ["64:ff9b::", 96],
  ["fc00::", 7],
  ["fe80::", 10],
  ["ff00::", 8],
];

const IPV4_MAPPED_PREFIX = "::ffff:";

const blockedAddresses = new BlockList();
for (const [network, prefix] of IPV4_BLOCKED_SUBNETS) {
  blockedAddresses.addSubnet(network, prefix, "ipv4");
}
for (const [network, prefix] of IPV6_BLOCKED_SUBNETS) {
  blockedAddresses.addSubnet(network, prefix, "ipv6");
}

const toMappedIPv4 = (address: string): string | null => {
  const lowered = address.toLowerCase();
  if (!lowered.startsWith(IPV4_MAPPED_PREFIX)) return null;
  const tail = lowered.slice(IPV4_MAPPED_PREFIX.length);
  if (isIPv4(tail)) return tail;
  const hexGroups = tail.split(":");
  if (hexGroups.length !== 2) return null;
  const [high, low] = hexGroups.map((group) => Number.parseInt(group, 16));
  if (Number.isNaN(high) || Number.isNaN(low)) return null;
  return [high >> 8, high & 0xff, low >> 8, low & 0xff].join(".");
};

export const isBlockedAddress = (address: string): boolean => {
  const mappedIPv4 = toMappedIPv4(address);
  if (mappedIPv4) return blockedAddresses.check(mappedIPv4, "ipv4");
  if (isIPv4(address)) return blockedAddresses.check(address, "ipv4");
  if (isIPv6(address)) return blockedAddresses.check(address, "ipv6");
  return true;
};
