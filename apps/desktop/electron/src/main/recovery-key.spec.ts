import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import { wordlist } from "@scure/bip39/wordlists/english.js";
import {
  generateRecoveryKey,
  readRecoveryKey,
  recoveryKeyFrom,
} from "./recovery-key.js";

const PUBLISHED_TEST_VECTORS = [
  {
    entropy: "00000000000000000000000000000000",
    words:
      "abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about",
  },
  {
    entropy: "7f7f7f7f7f7f7f7f7f7f7f7f7f7f7f7f",
    words:
      "legal winner thank year wave sausage worth useful legal winner thank yellow",
  },
  {
    entropy: "80808080808080808080808080808080",
    words:
      "letter advice cage absurd amount doctor acoustic avoid letter advice cage above",
  },
  {
    entropy: "ffffffffffffffffffffffffffffffff",
    words: "zoo zoo zoo zoo zoo zoo zoo zoo zoo zoo zoo wrong",
  },
];

describe("recovery key words", () => {
  it("generates 12 words from the English word list", () => {
    const recoveryKey = generateRecoveryKey();

    const words = recoveryKey.words.split(" ");
    expect(words).toHaveLength(12);
    expect(words.every((word) => wordlist.includes(word))).toBe(true);
  });

  it("generates a different recovery key each time", () => {
    const firstRecoveryKey = generateRecoveryKey();
    const secondRecoveryKey = generateRecoveryKey();

    expect(secondRecoveryKey.words).not.toBe(firstRecoveryKey.words);
  });

  it.each(PUBLISHED_TEST_VECTORS)(
    "turns $entropy into the published words",
    ({ entropy, words }) => {
      expect(recoveryKeyFrom(Buffer.from(entropy, "hex")).words).toBe(words);
    },
  );

  it.each(PUBLISHED_TEST_VECTORS)(
    "reads the published words back into $entropy",
    ({ entropy, words }) => {
      expect(
        Buffer.from(readRecoveryKey(words)?.secret ?? []).toString("hex"),
      ).toBe(entropy);
    },
  );

  it("reads back words typed in capitals", () => {
    const recoveryKey = generateRecoveryKey();
    const typedInCapitals = recoveryKey.words.toUpperCase();

    expect(readRecoveryKey(typedInCapitals)?.words).toBe(recoveryKey.words);
  });

  it("reads back words separated by extra spaces, tabs and line breaks", () => {
    const recoveryKey = generateRecoveryKey();
    const [first, second, ...rest] = recoveryKey.words.split(" ");
    const typedAcrossLines = `  ${first}\t\t${second}\n${rest.join("   ")}  `;

    expect(readRecoveryKey(typedAcrossLines)?.words).toBe(recoveryKey.words);
  });

  it("refuses words whose checksum doesn't match", () => {
    const allTheSameWord = Array.from({ length: 12 }, () => "zoo").join(" ");

    expect(readRecoveryKey(allTheSameWord)).toBeUndefined();
  });

  it("refuses a recovery key with a word missing", () => {
    const missingTheLastWord = generateRecoveryKey()
      .words.split(" ")
      .slice(0, 11)
      .join(" ");

    expect(readRecoveryKey(missingTheLastWord)).toBeUndefined();
  });

  it("refuses a word outside the English word list", () => {
    const [, ...rest] = generateRecoveryKey().words.split(" ");
    const withASpanishWord = ["mañana", ...rest].join(" ");

    expect(readRecoveryKey(withASpanishWord)).toBeUndefined();
  });

  it("refuses a 24-word key, which carries more than the recovery key's bits", () => {
    const twentyFourWords = recoveryKeyFrom(randomBytes(32)).words;

    expect(readRecoveryKey(twentyFourWords)).toBeUndefined();
  });
});
