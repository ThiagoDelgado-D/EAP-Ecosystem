import { describe, expect, it } from "vitest";
import { updatesInPlaceWork } from "./update-support.js";

describe("updatesInPlaceWork", () => {
  it("works for the installed Windows app", () => {
    expect(updatesInPlaceWork(true, "win32", {})).toBe(true);
  });

  it("works for an AppImage the learner runs as one", () => {
    expect(
      updatesInPlaceWork(true, "linux", {
        APPIMAGE: "/home/ada/Apps/Cauce.AppImage",
      }),
    ).toBe(true);
  });

  it("doesn't work for an AppImage that was extracted", () => {
    expect(updatesInPlaceWork(true, "linux", {})).toBe(false);
  });

  it("doesn't work when running from the repository", () => {
    expect(updatesInPlaceWork(false, "win32", {})).toBe(false);
  });
});
