import { randomBytes, randomUUID } from "node:crypto";
import {
  BackupDetailsUnreadableError,
  openBackupDetails,
  sealBackupDetails,
  type BackupDetails,
} from "./backup-details.js";

const aDatabaseKey = (): string => randomBytes(32).toString("hex");

const detailsOfALaptop = (): BackupDetails => ({
  appVersion: "1.0.0",
  operatingSystem: "win32",
  computerName: "Notebook de Ñandú",
  resources: 142,
  focusSessions: 37,
  learningPaths: 3,
  lastActivityAt: new Date().toISOString(),
});

describe("backup details", () => {
  it("opens with the database key and profile they were sealed with", () => {
    const databaseKey = aDatabaseKey();
    const profileId = randomUUID();
    const details = detailsOfALaptop();

    const sealed = sealBackupDetails(details, databaseKey, profileId);

    expect(openBackupDetails(sealed, databaseKey, profileId)).toEqual(details);
  });

  it("keeps a computer with no name as null", () => {
    const databaseKey = aDatabaseKey();
    const profileId = randomUUID();
    const unnamedComputer = { ...detailsOfALaptop(), computerName: null };

    const sealed = sealBackupDetails(unnamedComputer, databaseKey, profileId);

    expect(
      openBackupDetails(sealed, databaseKey, profileId).computerName,
    ).toBeNull();
  });

  it("doesn't show the details in what it writes", () => {
    const details = detailsOfALaptop();

    const sealed = sealBackupDetails(details, aDatabaseKey(), randomUUID());

    expect(JSON.stringify(sealed)).not.toContain(details.computerName);
  });

  it("refuses another database key", () => {
    const profileId = randomUUID();
    const sealed = sealBackupDetails(
      detailsOfALaptop(),
      aDatabaseKey(),
      profileId,
    );

    expect(() => openBackupDetails(sealed, aDatabaseKey(), profileId)).toThrow(
      BackupDetailsUnreadableError,
    );
  });

  it("refuses details moved to another profile's backup", () => {
    const databaseKey = aDatabaseKey();
    const sealed = sealBackupDetails(
      detailsOfALaptop(),
      databaseKey,
      randomUUID(),
    );

    expect(() => openBackupDetails(sealed, databaseKey, randomUUID())).toThrow(
      BackupDetailsUnreadableError,
    );
  });

  it("refuses details that were altered", () => {
    const databaseKey = aDatabaseKey();
    const profileId = randomUUID();
    const sealed = sealBackupDetails(
      detailsOfALaptop(),
      databaseKey,
      profileId,
    );
    const altered = Buffer.from(sealed.ciphertext, "base64");
    altered[0] ^= 1;

    expect(() =>
      openBackupDetails(
        { ...sealed, ciphertext: altered.toString("base64") },
        databaseKey,
        profileId,
      ),
    ).toThrow(BackupDetailsUnreadableError);
  });

  it("refuses a cipher it doesn't know", () => {
    const databaseKey = aDatabaseKey();
    const profileId = randomUUID();
    const sealed = sealBackupDetails(
      detailsOfALaptop(),
      databaseKey,
      profileId,
    );

    expect(() =>
      openBackupDetails(
        { ...sealed, cipher: "aes-128-cbc" },
        databaseKey,
        profileId,
      ),
    ).toThrow(BackupDetailsUnreadableError);
  });
});
