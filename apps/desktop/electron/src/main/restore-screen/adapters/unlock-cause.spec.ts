import { describe, expect, it } from "vitest";
import {
  DatabaseKeyMissingError,
  DatabaseKeyUnreadableError,
  KeystoreChangedError,
  KeystoreNotSavedError,
  KeystoreTimeoutError,
  KeystoreUnavailableError,
} from "../../database-key/index.js";
import { unlockCauseOf } from "./unlock-cause.js";

describe("unlockCauseOf", () => {
  it("should ask for the words when the keystore can't read the database key", () => {
    expect(unlockCauseOf(new DatabaseKeyUnreadableError())).toEqual({
      type: "key-unreadable",
    });
  });

  it("should ask for the words when the database key's file is gone", () => {
    expect(unlockCauseOf(new DatabaseKeyMissingError())).toEqual({
      type: "key-missing",
    });
  });

  it("should name both keystores when another one sealed the database key", () => {
    expect(
      unlockCauseOf(new KeystoreChangedError("kwallet6", "basic_text")),
    ).toEqual({
      type: "keystore-changed",
      savedKeystore: "kwallet6",
      currentKeystore: "basic_text",
    });
  });

  it.each([
    new KeystoreUnavailableError(),
    new KeystoreTimeoutError(),
    new KeystoreNotSavedError(),
  ])("should not ask for the words on $name", (error) => {
    expect(unlockCauseOf(error)).toBeUndefined();
  });
});
