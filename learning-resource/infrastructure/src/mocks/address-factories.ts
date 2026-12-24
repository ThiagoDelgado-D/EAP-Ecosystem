import { faker } from "@faker-js/faker";

const octet = () => faker.number.int({ min: 0, max: 255 });
const hexGroup = () =>
  faker.string.hexadecimal({ length: 4, casing: "lower", prefix: "" });

export const generatePublicIPv4 = () =>
  `${faker.number.int({ min: 1, max: 9 })}.${octet()}.${octet()}.${octet()}`;

export const generatePublicIPv6 = () =>
  `2a00:${hexGroup()}:${hexGroup()}::${hexGroup()}`;

export const generateLoopbackIPv4 = () => `127.${octet()}.${octet()}.${octet()}`;

export const generatePrivateIPv4 = () =>
  faker.helpers.arrayElement([
    `10.${octet()}.${octet()}.${octet()}`,
    `172.${faker.number.int({ min: 16, max: 31 })}.${octet()}.${octet()}`,
    `192.168.${octet()}.${octet()}`,
  ]);

export const generateSharedAddressSpaceIPv4 = () =>
  `100.${faker.number.int({ min: 64, max: 127 })}.${octet()}.${octet()}`;

export const generateLinkLocalIPv4 = () => `169.254.${octet()}.${octet()}`;

export const generateThisNetworkIPv4 = () => `0.${octet()}.${octet()}.${octet()}`;

export const generateUniqueLocalIPv6 = () =>
  `fd${faker.string.hexadecimal({ length: 2, casing: "lower", prefix: "" })}:${hexGroup()}::${hexGroup()}`;

export const generateLinkLocalIPv6 = () => `fe80::${hexGroup()}:${hexGroup()}`;

export const generateDottedMappedLoopback = () =>
  `::ffff:${generateLoopbackIPv4()}`;

export const generateHexMappedPrivate = () => {
  const high = (10 << 8) | octet();
  const low = (octet() << 8) | octet();
  return `::ffff:${high.toString(16)}:${low.toString(16)}`;
};

export const BLOCKED_ADDRESS_FAMILIES: ReadonlyArray<
  readonly [family: string, generate: () => string]
> = [
  ["IPv4 loopback", generateLoopbackIPv4],
  ["IPv4 private", generatePrivateIPv4],
  ["IPv4 shared address space", generateSharedAddressSpaceIPv4],
  ["IPv4 link-local", generateLinkLocalIPv4],
  ["IPv4 unspecified", () => "0.0.0.0"],
  ["IPv4 this-network", generateThisNetworkIPv4],
  ["IPv6 loopback", () => "::1"],
  ["IPv6 unspecified", () => "::"],
  ["IPv6 unique-local", generateUniqueLocalIPv6],
  ["IPv6 link-local", generateLinkLocalIPv6],
  ["IPv4-mapped IPv6 loopback, dotted", generateDottedMappedLoopback],
  ["IPv4-mapped IPv6 private, hex", generateHexMappedPrivate],
];
