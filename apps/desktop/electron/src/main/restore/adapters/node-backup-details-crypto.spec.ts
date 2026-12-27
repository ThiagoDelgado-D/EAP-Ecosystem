import { randomBytes, randomUUID } from "node:crypto";
import { backupDetailsAssociatedData } from "backup-envelope";
import { describe, expect, it } from "vitest";
import { nodeBackupDetailsCrypto } from "./node-backup-details-crypto.js";

const sealedByTheApiOnMain = {
  databaseKey:
    "aa7f03928118946cb9f294c6fd152e701eaa907fa3af3c91f9095119aa473028",
  profileId: "dbb8a474-1635-4b6b-8f33-20fdc6e341da",
  details: {
    appVersion: "1.0.0",
    operatingSystem: "linux",
    computerName: "Ada's laptop",
    resources: 42,
    focusSessions: 17,
    learningPaths: 3,
    lastActivityAt: "2026-12-26T21:14:05.000Z",
  },
  sealed: {
    cipher: "aes-256-gcm",
    nonce: "Q8NaofyW2A/qIhVJ",
    ciphertext:
      "YksQtXvytr4hcHagbWXudPTQQ/1tUQy2/Di5VXYsYasijcJIo4QWqY9ArVt/NHk0ZvGu9VUj7KISyY5u3B6dqJoh2YcC+lfevkNchn2OpAvljyUB2ER23VcGzHpqJRrQqXgsrQGr8oxPBSBl2miok8H3r0RI1UAa1hbUZ40S8jkUxEUhjy2ivCZmBZVKIQXLmJaaj3pyNVchESgAdDaXP7NZ36WhkFreUR2/yhrU",
    tag: "lm5MRFODmOdOfp2qmleD3A==",
  },
};

const { databaseKey, profileId, details, sealed } = sealedByTheApiOnMain;

const flipFirstByte = (base64: string): string => {
  const bytes = Buffer.from(base64, "base64");
  bytes[0] ^= 1;
  return bytes.toString("base64");
};

describe("nodeBackupDetailsCrypto", () => {
  it("should open details the API sealed", () => {
    const opened = nodeBackupDetailsCrypto.open(
      sealed,
      databaseKey,
      backupDetailsAssociatedData(profileId),
    );

    expect(JSON.parse(opened as string)).toEqual(details);
  });

  it("should open nothing with another database key", () => {
    expect(
      nodeBackupDetailsCrypto.open(
        sealed,
        randomBytes(32).toString("hex"),
        backupDetailsAssociatedData(profileId),
      ),
    ).toBeUndefined();
  });

  it("should open nothing for another profile", () => {
    expect(
      nodeBackupDetailsCrypto.open(
        sealed,
        databaseKey,
        backupDetailsAssociatedData(randomUUID()),
      ),
    ).toBeUndefined();
  });

  it("should open nothing once a byte of the ciphertext changed", () => {
    expect(
      nodeBackupDetailsCrypto.open(
        { ...sealed, ciphertext: flipFirstByte(sealed.ciphertext) },
        databaseKey,
        backupDetailsAssociatedData(profileId),
      ),
    ).toBeUndefined();
  });

  it("should open nothing with a nonce of the wrong size", () => {
    expect(
      nodeBackupDetailsCrypto.open(
        { ...sealed, nonce: "" },
        databaseKey,
        backupDetailsAssociatedData(profileId),
      ),
    ).toBeUndefined();
  });
});
