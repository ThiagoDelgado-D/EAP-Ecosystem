import { randomBytes, randomUUID } from "node:crypto";
import { backupDetailsAssociatedData } from "backup-envelope";
import { describe, expect, it } from "vitest";
import { nodeBackupDetailsCrypto } from "./node-backup-details-crypto.js";
import { sealedByTheApiOnMain } from "./testing/details-sealed-by-the-api.js";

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
