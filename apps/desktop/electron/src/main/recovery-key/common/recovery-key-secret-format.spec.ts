import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import { RECOVERY_KEY_BYTES } from "./recovery-key-words.js";
import { secretFromHex, secretToHex } from "./recovery-key-secret-format.js";

describe("secretToHex", () => {
  it("writes a secret as Node writes it in hex", () => {
    const secret = new Uint8Array(randomBytes(RECOVERY_KEY_BYTES));

    expect(secretToHex(secret)).toBe(Buffer.from(secret).toString("hex"));
  });

  it("keeps the leading zero of a small byte", () => {
    const secretStartingLow = new Uint8Array(RECOVERY_KEY_BYTES).fill(0x0a);

    expect(secretToHex(secretStartingLow)).toBe(
      "0a".repeat(RECOVERY_KEY_BYTES),
    );
  });
});

describe("secretFromHex", () => {
  it("reads back the secret it was written from", () => {
    const secret = new Uint8Array(randomBytes(RECOVERY_KEY_BYTES));

    expect(secretFromHex(secretToHex(secret))).toEqual(secret);
  });

  it.each([
    ["a secret one byte short", "ab".repeat(RECOVERY_KEY_BYTES - 1)],
    ["a secret one byte long", "cd".repeat(RECOVERY_KEY_BYTES + 1)],
    ["capital letters", "EF".repeat(RECOVERY_KEY_BYTES)],
    ["a character outside hex", `${"12".repeat(RECOVERY_KEY_BYTES - 1)}g3`],
    ["nothing", ""],
  ])("refuses %s", (_, hex) => {
    expect(secretFromHex(hex)).toBeUndefined();
  });
});
