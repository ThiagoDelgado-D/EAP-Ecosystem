import { randomBytes, randomUUID } from "node:crypto";
import {
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { wordlist } from "@scure/bip39/wordlists/english.js";
import {
  generateRecoveryKey,
  readRecoveryKey,
  readWrappedDatabaseKey,
  recoveryKeyFingerprint,
  RecoveryKeyMismatchError,
  unwrapDatabaseKey,
  wrapDatabaseKey,
  wrappedDatabaseKeyFrom,
  WrappedKeyUnreadableError,
  writeWrappedDatabaseKey,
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

describe("the wrapped key file", () => {
  let dataFolder: string;
  let wrappedKeyFile: string;
  let wrapped: WrappedDatabaseKey;
  let databaseKey: string;
  let recoveryKey: ReturnType<typeof generateRecoveryKey>;

  beforeEach(() => {
    dataFolder = mkdtempSync(join(tmpdir(), "cauce-recovery-"));
    wrappedKeyFile = join(dataFolder, "wrapped-database-key.json");
    databaseKey = newDatabaseKey();
    recoveryKey = generateRecoveryKey();
    wrapped = wrapDatabaseKey(databaseKey, recoveryKey, randomUUID());
  });

  afterEach(() => {
    rmSync(dataFolder, { recursive: true, force: true });
  });

  it("reads back what was written", () => {
    writeWrappedDatabaseKey(wrappedKeyFile, wrapped);

    expect(readWrappedDatabaseKey(wrappedKeyFile)).toEqual(wrapped);
  });

  it("starts with the format version and the algorithms", () => {
    writeWrappedDatabaseKey(wrappedKeyFile, wrapped);

    const written = JSON.parse(readFileSync(wrappedKeyFile, "utf8")) as Record<
      string,
      unknown
    >;
    expect(Object.keys(written).slice(0, 3)).toEqual([
      "format",
      "keyDerivation",
      "cipher",
    ]);
    expect(written).toMatchObject({
      format: 1,
      keyDerivation: "hkdf-sha256",
      cipher: "aes-256-gcm",
    });
  });

  it("holds neither the database key nor the recovery key's words", () => {
    writeWrappedDatabaseKey(wrappedKeyFile, wrapped);

    const written = readFileSync(wrappedKeyFile, "utf8");
    expect(written).not.toContain(databaseKey);
    expect(written).not.toContain(
      Buffer.from(databaseKey, "hex").toString("base64"),
    );
    expect(written).not.toContain(recoveryKey.words.split(" ")[0] + " ");
  });

  it.skipIf(process.platform === "win32")(
    "is readable only by its owner",
    () => {
      writeWrappedDatabaseKey(
        join(dataFolder, "nested", "wrapped-database-key.json"),
        wrapped,
      );

      expect(
        statSync(join(dataFolder, "nested", "wrapped-database-key.json")).mode &
          0o777,
      ).toBe(0o600);
      expect(statSync(join(dataFolder, "nested")).mode & 0o777).toBe(0o700);
    },
  );

  it("refuses a file that isn't JSON", () => {
    writeFileSync(wrappedKeyFile, "not a wrapped key");

    expect(() => readWrappedDatabaseKey(wrappedKeyFile)).toThrow(
      new WrappedKeyUnreadableError(),
    );
  });

  it("refuses a missing file", () => {
    expect(() => readWrappedDatabaseKey(wrappedKeyFile)).toThrow(
      new WrappedKeyUnreadableError(),
    );
  });

  it.each([
    { change: "a newer format version", field: "format", value: 2 },
    {
      change: "another key derivation",
      field: "keyDerivation",
      value: "argon2id",
    },
    { change: "another cipher", field: "cipher", value: "aes-256-cbc" },
    { change: "a salt that isn't text", field: "salt", value: 42 },
    { change: "no tag", field: "tag", value: undefined },
  ])("refuses a wrapped key with $change", ({ field, value }) => {
    const changed: Record<string, unknown> = { ...wrapped, [field]: value };

    expect(() => wrappedDatabaseKeyFrom(changed)).toThrow(
      new WrappedKeyUnreadableError(),
    );
  });
});
