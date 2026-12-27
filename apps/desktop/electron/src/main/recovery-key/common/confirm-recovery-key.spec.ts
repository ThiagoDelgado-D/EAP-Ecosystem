import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import { confirmRecoveryKey } from "./confirm-recovery-key.js";
import { FakeRecoveryKeyStorage } from "./testing/fake-recovery-key-storage.js";

describe("confirmRecoveryKey", () => {
  it("should drop the pending key and keep the wrapped key", () => {
    const wrappedKeyOnFile = { format: 1, fingerprint: "confirmed-key" };
    const storage = new FakeRecoveryKeyStorage(wrappedKeyOnFile, {
      backend: "gnome_libsecret",
      encryptedSecret: new Uint8Array(randomBytes(48)),
    });

    confirmRecoveryKey({ storage });

    expect(storage.hasPendingKey()).toBe(false);
    expect(storage.readWrappedKey()).toBe(wrappedKeyOnFile);
  });
});
