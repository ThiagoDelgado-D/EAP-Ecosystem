import { describe, expect, it } from "vitest";
import { generateRecoveryKey } from "../recovery-key/recovery-key.js";
import {
  challengeFor,
  checkChallenge,
  testChallenge,
  WORDS_TO_TYPE_BACK,
} from "./recovery-key-challenge.js";

describe("challengeFor", () => {
  it("should ask for three different positions among the 12 words, in order", () => {
    const challenge = challengeFor(generateRecoveryKey(), "show");

    expect(challenge.words).toHaveLength(12);
    expect(new Set(challenge.positions).size).toBe(WORDS_TO_TYPE_BACK);
    expect(
      challenge.positions.every((position) => position >= 1 && position <= 12),
    ).toBe(true);
    expect(challenge.positions).toEqual(
      [...challenge.positions].sort((a, b) => a - b),
    );
  });

  it("should vary the positions it asks for", () => {
    const recoveryKey = generateRecoveryKey();

    const askedPositions = new Set(
      Array.from({ length: 40 }, () =>
        challengeFor(recoveryKey, "replace").positions.join(),
      ),
    );

    expect(askedPositions.size).toBeGreaterThan(1);
  });
});

describe("testChallenge", () => {
  it("should ask for all 12 words without showing any", () => {
    expect(testChallenge()).toEqual({
      mode: "test",
      words: [],
      positions: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    });
  });
});

describe("checkChallenge", () => {
  const challenge = {
    mode: "show" as const,
    words:
      "legal winner thank year wave sausage worth useful legal winner thank yellow".split(
        " ",
      ),
    positions: [2, 6, 12],
  };

  it("should confirm the right words whatever their case and surrounding spaces", () => {
    expect(
      checkChallenge(challenge, [" Winner", "SAUSAGE ", "yellow"]),
    ).toEqual({ confirmed: true });
  });

  it("should name each position that doesn't match", () => {
    expect(checkChallenge(challenge, ["winner", "sausages", "yell"])).toEqual({
      confirmed: false,
      wrongPositions: [6, 12],
    });
  });

  it("should count a missing word as wrong", () => {
    expect(checkChallenge(challenge, ["winner"])).toEqual({
      confirmed: false,
      wrongPositions: [6, 12],
    });
  });

  it.each([
    ["nothing", undefined],
    ["a single string", "winner sausage yellow"],
    ["words that aren't text", [2, 6, 12]],
  ])("should refuse %s instead of a list of words", (_, malformed) => {
    expect(checkChallenge(challenge, malformed)).toEqual({
      confirmed: false,
      wrongPositions: [2, 6, 12],
    });
  });
});
