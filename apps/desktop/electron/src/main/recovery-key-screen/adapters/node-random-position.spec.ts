import { describe, expect, it } from "vitest";
import { nodeRandomPosition } from "./node-random-position.js";

describe("nodeRandomPosition", () => {
  it("should land on every position among the words, and only on them", () => {
    const words = 12;

    const drawn = new Set(
      Array.from({ length: 600 }, () => nodeRandomPosition.among(words)),
    );

    expect([...drawn].sort((a, b) => a - b)).toEqual(
      Array.from({ length: words }, (_, index) => index + 1),
    );
  });
});
