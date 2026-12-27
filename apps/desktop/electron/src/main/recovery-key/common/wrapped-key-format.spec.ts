import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import { WrappedKeyUnreadableError } from "./recovery-key.errors.js";
import type { WrappedDatabaseKey } from "./recovery-key.types.js";
import { wrappedDatabaseKeyFrom } from "./wrapped-key-format.js";

const base64Of = (bytes: number): string =>
  randomBytes(bytes).toString("base64");

const wellFormedWrappedKey = (): WrappedDatabaseKey => ({
  format: 1,
  keyDerivation: "hkdf-sha256",
  cipher: "aes-256-gcm",
  fingerprint: randomBytes(16).toString("hex"),
  salt: base64Of(32),
  nonce: base64Of(12),
  ciphertext: base64Of(32),
  tag: base64Of(16),
});

describe("wrappedDatabaseKeyFrom", () => {
  it("accepts a wrapped key in the current format", () => {
    const wrapped = wellFormedWrappedKey();

    expect(wrappedDatabaseKeyFrom(wrapped)).toEqual(wrapped);
  });

  it("keeps only the fields the format names", () => {
    const wrapped = wellFormedWrappedKey();
    const withAnExtraField = { ...wrapped, databaseKey: base64Of(32) };

    expect(wrappedDatabaseKeyFrom(withAnExtraField)).toEqual(wrapped);
  });

  it.each([
    { change: "a newer format version", field: "format", value: 2 },
    {
      change: "another key derivation",
      field: "keyDerivation",
      value: "argon2id",
    },
    { change: "another cipher", field: "cipher", value: "aes-256-cbc" },
    { change: "a salt that isn't text", field: "salt", value: 42 },
    { change: "no tag", field: "tag", value: undefined },
  ])("refuses a wrapped key with $change", ({ field, value }) => {
    const changed: Record<string, unknown> = {
      ...wellFormedWrappedKey(),
      [field]: value,
    };

    expect(wrappedDatabaseKeyFrom(changed)).toEqual(
      new WrappedKeyUnreadableError(),
    );
  });

  it.each([
    ["nothing", null],
    ["text", "not a wrapped key"],
    ["a list", [1, "hkdf-sha256", "aes-256-gcm"]],
  ])("refuses %s in place of a wrapped key", (_, value) => {
    expect(wrappedDatabaseKeyFrom(value)).toEqual(
      new WrappedKeyUnreadableError(),
    );
  });
});
