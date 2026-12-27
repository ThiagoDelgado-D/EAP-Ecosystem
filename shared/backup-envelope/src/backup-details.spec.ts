import { faker } from "@faker-js/faker";
import { describe, expect, it } from "vitest";
import {
  backupDetailsAssociatedData,
  BackupDetailsUnreadableError,
  readBackupDetails,
} from "./backup-details.js";
import { generateBackupDetails } from "./testing/envelope-fixtures.js";

const writtenDetailsWith = (changes: Record<string, unknown>): string =>
  JSON.stringify({ ...generateBackupDetails(), ...changes });

describe("backupDetailsAssociatedData", () => {
  it("binds the details to the key's label and the backup's profile, byte for byte as the API sealed them", () => {
    const profileOfTheBackup = faker.string.uuid();

    expect(backupDetailsAssociatedData(profileOfTheBackup)).toBe(
      `{"label":"cauce/desktop/backup-details/v1","profileId":"${profileOfTheBackup}"}`,
    );
  });
});

describe("readBackupDetails", () => {
  it("reads back the details a backup was sealed with", () => {
    const details = generateBackupDetails();

    expect(readBackupDetails(JSON.stringify(details))).toEqual(details);
  });

  it("reads a backup from a computer without a name and with nothing recorded yet", () => {
    const fromAnEmptyProfile = generateBackupDetails({
      computerName: null,
      resources: 0,
      focusSessions: 0,
      learningPaths: 0,
      lastActivityAt: null,
    });

    expect(readBackupDetails(JSON.stringify(fromAnEmptyProfile))).toEqual(
      fromAnEmptyProfile,
    );
  });

  it("keeps only the fields it knows", () => {
    const details = generateBackupDetails();

    expect(
      readBackupDetails(
        JSON.stringify({ ...details, injected: faker.lorem.word() }),
      ),
    ).toEqual(details);
  });

  it("refuses text that isn't JSON", () => {
    expect(readBackupDetails("{ cut short")).toBeInstanceOf(
      BackupDetailsUnreadableError,
    );
  });

  it("refuses details without the app version", () => {
    expect(
      readBackupDetails(writtenDetailsWith({ appVersion: undefined })),
    ).toBeInstanceOf(BackupDetailsUnreadableError);
  });

  it("refuses a computer name that isn't text", () => {
    expect(
      readBackupDetails(
        writtenDetailsWith({ computerName: faker.number.int() }),
      ),
    ).toBeInstanceOf(BackupDetailsUnreadableError);
  });

  it("refuses a negative count", () => {
    expect(
      readBackupDetails(
        writtenDetailsWith({
          focusSessions: -faker.number.int({ min: 1, max: 50 }),
        }),
      ),
    ).toBeInstanceOf(BackupDetailsUnreadableError);
  });

  it("refuses a count that isn't whole", () => {
    expect(
      readBackupDetails(
        writtenDetailsWith({
          learningPaths: faker.number.float({ min: 0.1, max: 0.9 }),
        }),
      ),
    ).toBeInstanceOf(BackupDetailsUnreadableError);
  });

  it("refuses a last activity that isn't a date", () => {
    expect(
      readBackupDetails(writtenDetailsWith({ lastActivityAt: "last tuesday" })),
    ).toBeInstanceOf(BackupDetailsUnreadableError);
  });
});
