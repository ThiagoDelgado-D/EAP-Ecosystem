import { describe, expect, it } from "vitest";
import { preferredPasswordStore } from "./password-store-preference.js";

const launchedPlainly = ["/opt/Cauce/cauce"];

describe("preferredPasswordStore", () => {
  it("should ask for the Secret Service on a desktop Electron doesn't recognize", () => {
    expect(preferredPasswordStore("linux", "Hyprland", launchedPlainly)).toBe("gnome-libsecret");
  });

  it("should ask for the Secret Service when no desktop is named", () => {
    expect(preferredPasswordStore("linux", undefined, launchedPlainly)).toBe("gnome-libsecret");
  });

  it("should leave KDE to its own wallet", () => {
    expect(preferredPasswordStore("linux", "KDE", launchedPlainly)).toBeUndefined();
  });

  it("should recognize KDE among several desktop names", () => {
    expect(preferredPasswordStore("linux", "neon:kde", launchedPlainly)).toBeUndefined();
  });

  it("should respect a store the learner chose when launching", () => {
    const launchedWithKwallet = [...launchedPlainly, "--password-store=kwallet6"];

    expect(preferredPasswordStore("linux", "Hyprland", launchedWithKwallet)).toBeUndefined();
  });

  it("should leave Windows and macOS to their only keystore", () => {
    expect(preferredPasswordStore("win32", undefined, launchedPlainly)).toBeUndefined();
    expect(preferredPasswordStore("darwin", undefined, launchedPlainly)).toBeUndefined();
  });
});
