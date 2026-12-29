import { describe, expect, it } from "vitest";
import {
  BackupFromNewerVersionError,
  BackupKeyNotKeptError,
  BackupNotPlacedError,
  BackupUnusableError,
  RestoreUnavailableError,
} from "../../restore/index.js";
import { placingFrom } from "./restore-copy-placer.js";

describe("placingFrom", () => {
  it("should say the copy is in place with its key kept", () => {
    expect(placingFrom(undefined)).toEqual({ placed: true, keyKept: true });
  });

  it("should say the copy is in place even when the keystore didn't keep its key", () => {
    expect(placingFrom(new BackupKeyNotKeptError())).toEqual({
      placed: true,
      keyKept: false,
    });
  });

  it.each([
    [
      "a newer Cauce made it",
      new BackupFromNewerVersionError(),
      "made-by-newer-cauce",
    ],
    [
      "this Cauce can't tell versions apart",
      new RestoreUnavailableError(),
      "restore-unavailable",
    ],
    ["it couldn't be put in place", new BackupNotPlacedError(), "not-placed"],
    ["it's damaged", new BackupUnusableError(), "copy-damaged"],
  ])("should say the copy wasn't placed when %s", (_, error, problem) => {
    expect(placingFrom(error)).toEqual({ placed: false, problem });
  });
});
