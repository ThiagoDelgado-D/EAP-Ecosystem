import { describe, expect, it } from "vitest";
import { WINDOW_PARTITION } from "./window-session.js";

describe("WINDOW_PARTITION", () => {
  it("should keep the window's session in memory", () => {
    expect(WINDOW_PARTITION.startsWith("persist:")).toBe(false);
  });
});
