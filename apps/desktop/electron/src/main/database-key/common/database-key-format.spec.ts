import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import { isDatabaseKey } from "./database-key-format.js";

const DATABASE_KEY_BYTES = 32;

describe("isDatabaseKey", () => {
  it("should accept a 256-bit key written in lowercase hexadecimal", () => {
    const generatedKey = randomBytes(DATABASE_KEY_BYTES).toString("hex");

    expect(isDatabaseKey(generatedKey)).toBe(true);
  });

  it("should refuse a key written in uppercase", () => {
    const shoutedKey = randomBytes(DATABASE_KEY_BYTES)
      .toString("hex")
      .toUpperCase();

    expect(isDatabaseKey(shoutedKey)).toBe(false);
  });

  it("should refuse a key that is a byte short", () => {
    const truncatedKey = randomBytes(DATABASE_KEY_BYTES - 1).toString("hex");

    expect(isDatabaseKey(truncatedKey)).toBe(false);
  });

  it("should refuse a secret that isn't hexadecimal", () => {
    const base64Secret = randomBytes(DATABASE_KEY_BYTES).toString("base64");

    expect(isDatabaseKey(base64Secret)).toBe(false);
  });
});
