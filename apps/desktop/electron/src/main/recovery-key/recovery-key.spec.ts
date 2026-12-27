import { randomBytes, randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { wordlist } from "@scure/bip39/wordlists/english.js";
import {
  generateRecoveryKey,
  readRecoveryKey,
  recoveryKeyFingerprint,
  RecoveryKeyMismatchError,
  unwrapDatabaseKey,
  wrapDatabaseKey,
  WrappedKeyUnreadableError,
  type WrappedDatabaseKey,
} from "./recovery-key.js";

const newDatabaseKey = (): string => randomBytes(32).toString("hex");

const flipFirstByte = (base64: string): string => {
  const bytes = Buffer.from(base64, "base64");
  bytes[0] = bytes[0] ^ 0xff;
  return bytes.toString("base64");
};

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
});

describe("recovery key fingerprint", () => {
  it("is the same for the same recovery key typed again", () => {
    const recoveryKey = generateRecoveryKey();
    const typedAgain = readRecoveryKey(recoveryKey.words.toUpperCase());

    expect(typedAgain && recoveryKeyFingerprint(typedAgain)).toBe(
      recoveryKeyFingerprint(recoveryKey),
    );
  });

  it("differs between two recovery keys", () => {
    expect(recoveryKeyFingerprint(generateRecoveryKey())).not.toBe(
      recoveryKeyFingerprint(generateRecoveryKey()),
    );
  });
});

describe("wrapping the database key", () => {
  let databaseKey: string;
  let profileId: string;

  beforeEach(() => {
    databaseKey = newDatabaseKey();
    profileId = randomUUID();
  });

  it("unwraps the database key with the same recovery key and profile", () => {
    const recoveryKey = generateRecoveryKey();
    const wrapped = wrapDatabaseKey(databaseKey, recoveryKey, profileId);

    expect(unwrapDatabaseKey(wrapped, recoveryKey, profileId)).toBe(
      databaseKey,
    );
  });

  it("unwraps the database key with the words typed back", () => {
    const recoveryKey = generateRecoveryKey();
    const wrapped = wrapDatabaseKey(databaseKey, recoveryKey, profileId);
    const typedBack = readRecoveryKey(recoveryKey.words.toUpperCase());

    expect(typedBack && unwrapDatabaseKey(wrapped, typedBack, profileId)).toBe(
      databaseKey,
    );
  });

  it("records the recovery key's fingerprint", () => {
    const recoveryKey = generateRecoveryKey();

    expect(
      wrapDatabaseKey(databaseKey, recoveryKey, profileId).fingerprint,
    ).toBe(recoveryKeyFingerprint(recoveryKey));
  });

  it("uses a new salt and nonce every time it wraps", () => {
    const recoveryKey = generateRecoveryKey();
    const firstWrap = wrapDatabaseKey(databaseKey, recoveryKey, profileId);
    const secondWrap = wrapDatabaseKey(databaseKey, recoveryKey, profileId);

    expect(secondWrap.salt).not.toBe(firstWrap.salt);
    expect(secondWrap.nonce).not.toBe(firstWrap.nonce);
    expect(secondWrap.ciphertext).not.toBe(firstWrap.ciphertext);
  });

  it("refuses another recovery key", () => {
    const wrapped = wrapDatabaseKey(
      databaseKey,
      generateRecoveryKey(),
      profileId,
    );
    const anotherRecoveryKey = generateRecoveryKey();

    expect(() =>
      unwrapDatabaseKey(wrapped, anotherRecoveryKey, profileId),
    ).toThrow(new RecoveryKeyMismatchError());
  });

  it("refuses another profile's wrapped key", () => {
    const recoveryKey = generateRecoveryKey();
    const wrapped = wrapDatabaseKey(databaseKey, recoveryKey, profileId);
    const anotherProfileId = randomUUID();

    expect(() =>
      unwrapDatabaseKey(wrapped, recoveryKey, anotherProfileId),
    ).toThrow(new WrappedKeyUnreadableError());
  });

  it.each(["salt", "nonce", "ciphertext", "tag"] as const)(
    "refuses a wrapped key whose %s was changed",
    (field) => {
      const recoveryKey = generateRecoveryKey();
      const wrapped = wrapDatabaseKey(databaseKey, recoveryKey, profileId);
      const tampered: WrappedDatabaseKey = {
        ...wrapped,
        [field]: flipFirstByte(wrapped[field]),
      };

      expect(() => unwrapDatabaseKey(tampered, recoveryKey, profileId)).toThrow(
        new WrappedKeyUnreadableError(),
      );
    },
  );
});
