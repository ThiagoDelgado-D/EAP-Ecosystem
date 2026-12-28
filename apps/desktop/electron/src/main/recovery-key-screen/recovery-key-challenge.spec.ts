import { describe, expect, it } from "vitest";
import type { RecoveryKey } from "../recovery-key/index.js";
import {
  challengeFor,
  checkChallenge,
  testChallenge,
  WORDS_TO_TYPE_BACK,
} from "./recovery-key-challenge.js";
import { FakeRandomPosition } from "./common/testing/fake-random-position.js";

const aRecoveryKey = (): RecoveryKey => ({
  words:
    "letter advice cage absurd amount doctor acoustic avoid letter advice cage above",
  secret: crypto.getRandomValues(new Uint8Array(16)),
});

describe("challengeFor", () => {
  it("should ask for three different positions among the 12 words, in order", () => {
    const randomPosition = new FakeRandomPosition([9, 2, 9, 5]);

    const challenge = challengeFor(
      { randomPosition },
      { recoveryKey: aRecoveryKey(), mode: "show" },
    );

    expect(challenge.words).toHaveLength(12);
    expect(challenge.positions).toHaveLength(WORDS_TO_TYPE_BACK);
    expect(challenge.positions).toEqual([2, 5, 9]);
  });

  it("should show the words of the key it was given, in the mode it was asked for", () => {
    const recoveryKey = aRecoveryKey();

    const challenge = challengeFor(
      { randomPosition: new FakeRandomPosition([12, 1, 7]) },
      { recoveryKey, mode: "replace" },
    );

    expect(challenge).toEqual({
      mode: "replace",
      words: recoveryKey.words.split(" "),
      positions: [1, 7, 12],
    });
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
