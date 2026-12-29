import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  KeystoreNotSavedError,
  KeystoreTimeoutError,
  KeystoreUnavailableError,
  RecoveryKeyRejectedError,
  UnlockUnavailableError,
} from "../../database-key/index.js";
import { unlockingFrom } from "./database-key-unlocker.js";

describe("unlockingFrom", () => {
  it("should hand over the database key the words unlocked", () => {
    const databaseKey = randomBytes(32).toString("hex");

    expect(unlockingFrom(databaseKey)).toEqual({ unlocked: true, databaseKey });
  });

  it("should say the words don't open the database", () => {
    expect(unlockingFrom(new RecoveryKeyRejectedError())).toEqual({
      unlocked: false,
      problem: "words-rejected",
    });
  });

  it("should say this computer keeps no copy of the key the words open", () => {
    expect(unlockingFrom(new UnlockUnavailableError())).toEqual({
      unlocked: false,
      problem: "no-copy-on-this-computer",
    });
  });

  it.each([
    ["the keystore didn't save the key", new KeystoreNotSavedError()],
    ["the keystore isn't there", new KeystoreUnavailableError()],
    ["the keystore didn't answer in time", new KeystoreTimeoutError()],
  ])("should say the keystore didn't keep the key when %s", (_, error) => {
    expect(unlockingFrom(error)).toEqual({
      unlocked: false,
      problem: "keystore-not-saved",
    });
  });
});
