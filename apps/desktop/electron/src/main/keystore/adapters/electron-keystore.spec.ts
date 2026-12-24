import { describe, expect, it, vi } from "vitest";

vi.mock("electron", () => ({ safeStorage: {} }));

const { isProtectedCiphertext } = await import("./electron-keystore.js");

const sealedBy = (prefix: string) => Buffer.concat([Buffer.from(prefix), Buffer.alloc(16)]);

describe("isProtectedCiphertext", () => {
  it("should accept what Linux encrypted with the keyring's key", () => {
    expect(isProtectedCiphertext("linux", sealedBy("v11"))).toBe(true);
  });

  it("should reject what Linux encrypted with Chromium's built-in key", () => {
    expect(isProtectedCiphertext("linux", sealedBy("v10"))).toBe(false);
  });

  it("should reject a format it doesn't know instead of trusting it", () => {
    expect(isProtectedCiphertext("linux", sealedBy("v12"))).toBe(false);
  });

  it("should leave Windows and macOS to their only keystore", () => {
    expect(isProtectedCiphertext("win32", sealedBy("v10"))).toBe(true);
    expect(isProtectedCiphertext("darwin", sealedBy("v10"))).toBe(true);
  });
});
