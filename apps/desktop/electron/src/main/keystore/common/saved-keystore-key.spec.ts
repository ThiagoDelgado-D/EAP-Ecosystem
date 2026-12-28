import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import { holdsKeystoreKey } from "./saved-keystore-key.js";

const sealedKeystoreKey = () =>
  Buffer.concat([Buffer.from("DPAPI"), randomBytes(48)]).toString("base64");

describe("holdsKeystoreKey", () => {
  it("should find the keystore's key among the other saved settings", () => {
    const localState = JSON.stringify({
      browser: { enabled_labs_experiments: [] },
      os_crypt: { encrypted_key: sealedKeystoreKey() },
    });

    expect(holdsKeystoreKey(localState)).toBe(true);
  });

  it("should not find a key before the settings file exists", () => {
    expect(holdsKeystoreKey(undefined)).toBe(false);
  });

  it("should not find a key in settings saved before the keystore made one", () => {
    const savedEarly = JSON.stringify({ user_experience_metrics: {} });

    expect(holdsKeystoreKey(savedEarly)).toBe(false);
  });

  it("should not find a key whose value is empty", () => {
    const emptyKey = JSON.stringify({ os_crypt: { encrypted_key: "" } });

    expect(holdsKeystoreKey(emptyKey)).toBe(false);
  });

  it("should not find a key in a settings file that doesn't parse", () => {
    const cutShort = `{"os_crypt":{"encrypted_key":"${sealedKeystoreKey()}`;

    expect(holdsKeystoreKey(cutShort)).toBe(false);
  });
});
