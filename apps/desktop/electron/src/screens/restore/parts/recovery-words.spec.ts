import { describe, expect, it } from "vitest";
import {
  completionOf,
  RECOVERY_KEY_LENGTH,
  spreadFrom,
  wordProblem,
  wordsFromPaste,
} from "./recovery-words.js";

const wordList = ["abandon", "ability", "able", "zebra", "zero", "zone"];

const emptyKey = (): string[] => Array<string>(RECOVERY_KEY_LENGTH).fill("");

describe("wordsFromPaste", () => {
  it("should split pasted words on any whitespace and lower their case", () => {
    expect(wordsFromPaste("  Zebra\tzero\n\nABLE  ")).toEqual([
      "zebra",
      "zero",
      "able",
    ]);
  });

  it("should leave out the numbers of a list copied with them", () => {
    expect(wordsFromPaste("1. abandon 2) ability 3 zone")).toEqual([
      "abandon",
      "ability",
      "zone",
    ]);
  });

  it("should give no words for a paste of only spaces", () => {
    expect(wordsFromPaste(" \n ")).toEqual([]);
  });
});

describe("spreadFrom", () => {
  it("should place the pasted words from the field they were pasted in", () => {
    const typed = emptyKey();
    typed[0] = "abandon";

    const spread = spreadFrom(typed, 1, ["ability", "able"]);

    expect(spread.slice(0, 4)).toEqual(["abandon", "ability", "able", ""]);
  });

  it("should drop the words that don't fit after the last field", () => {
    const spread = spreadFrom(emptyKey(), RECOVERY_KEY_LENGTH - 1, [
      "zebra",
      "zero",
      "zone",
    ]);

    expect(spread).toHaveLength(RECOVERY_KEY_LENGTH);
    expect(spread.at(-1)).toBe("zebra");
  });

  it("should leave the words already typed untouched", () => {
    const typed = emptyKey();

    spreadFrom(typed, 0, ["zone"]);

    expect(typed).toEqual(emptyKey());
  });
});

describe("completionOf", () => {
  it("should complete a beginning only one word has", () => {
    expect(completionOf("zeb", wordList)).toBe("zebra");
  });

  it("should not complete a beginning several words share", () => {
    expect(completionOf("ab", wordList)).toBeUndefined();
  });

  it("should not complete a word already typed in full", () => {
    expect(completionOf("able", wordList)).toBeUndefined();
  });

  it("should not complete an empty field", () => {
    expect(completionOf("", wordList)).toBeUndefined();
  });
});

describe("wordProblem", () => {
  it("should find nothing wrong with a word from the list", () => {
    expect(wordProblem("zone", wordList)).toBeNull();
  });

  it("should tell a field still to be typed", () => {
    expect(wordProblem("", wordList)).toBe("missing");
  });

  it("should tell a word left halfway", () => {
    expect(wordProblem("abili", wordList)).toBe("unfinished");
  });

  it("should tell a word that isn't in the list", () => {
    expect(wordProblem("zenith", wordList)).toBe("not-a-word");
  });
});
