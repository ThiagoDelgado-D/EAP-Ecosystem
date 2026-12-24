import { describe, expect, test } from "vitest";
import { faker } from "@faker-js/faker";
import { isBlockedAddress } from "./blocked-address.js";
import {
  BLOCKED_ADDRESS_FAMILIES,
  generatePublicIPv4,
  generatePublicIPv6,
} from "../../mocks/address-factories.js";

describe("isBlockedAddress", () => {
  test.each(BLOCKED_ADDRESS_FAMILIES)("blocks an %s address", (_family, generate) => {
    expect(isBlockedAddress(generate())).toBe(true);
  });

  test("allows a public IPv4 address", () => {
    expect(isBlockedAddress(generatePublicIPv4())).toBe(false);
  });

  test("allows a public IPv6 address", () => {
    expect(isBlockedAddress(generatePublicIPv6())).toBe(false);
  });

  test("allows a public IPv4 address written as IPv4-mapped IPv6", () => {
    expect(isBlockedAddress(`::ffff:${generatePublicIPv4()}`)).toBe(false);
  });

  test("treats a hostname as blocked because it is not an address", () => {
    expect(isBlockedAddress(faker.internet.domainName())).toBe(true);
  });
});
