import { faker } from "@faker-js/faker";
import { describe, expect, it } from "vitest";
import { backupDetailsAssociatedData } from "./backup-details.js";

describe("backupDetailsAssociatedData", () => {
  it("binds the details to the key's label and the backup's profile, byte for byte as the API sealed them", () => {
    const profileOfTheBackup = faker.string.uuid();

    expect(backupDetailsAssociatedData(profileOfTheBackup)).toBe(
      `{"label":"cauce/desktop/backup-details/v1","profileId":"${profileOfTheBackup}"}`,
    );
  });
});
