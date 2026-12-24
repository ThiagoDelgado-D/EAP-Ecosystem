import { describe, expect, it } from "vitest";
import { describeSystem } from "./system-description.js";

describe("describeSystem", () => {
  it("names Windows by its everyday name", () => {
    expect(
      describeSystem({ platform: "win32", release: "10.0.22631", arch: "x64" }),
    ).toBe("Windows 10.0.22631 (x64)");
  });

  it("names Linux with its kernel release", () => {
    expect(
      describeSystem({
        platform: "linux",
        release: "6.12.4-arch1-1",
        arch: "arm64",
      }),
    ).toBe("Linux 6.12.4-arch1-1 (arm64)");
  });

  it("names macOS by its everyday name", () => {
    expect(
      describeSystem({ platform: "darwin", release: "24.1.0", arch: "arm64" }),
    ).toBe("macOS 24.1.0 (arm64)");
  });

  it("keeps a platform it has no name for as it is", () => {
    expect(
      describeSystem({
        platform: "freebsd",
        release: "14.1-RELEASE",
        arch: "x64",
      }),
    ).toBe("freebsd 14.1-RELEASE (x64)");
  });
});
