import { faker } from "@faker-js/faker";
import { jest } from "@jest/globals";
import { BackupService, type FolderState } from "./backup-service.js";
import { BackupsController } from "./backups.controller.js";

describe("BackupsController", () => {
  const controllerReporting = (states: FolderState[]): BackupsController => {
    const backups = { lastBackups: jest.fn(() => states) };
    return new BackupsController(backups as unknown as BackupService);
  };

  it("reports no second folder when the learner never chose one", () => {
    const dataFolder: FolderState = {
      folder: faker.system.directoryPath(),
      state: "present",
      lastBackupAt: faker.date.recent().toISOString(),
    };

    expect(controllerReporting([dataFolder]).folders()).toEqual({
      localFolder: dataFolder,
      secondFolder: null,
    });
  });

  it("reports the second folder apart from the data folder", () => {
    const dataFolder: FolderState = {
      folder: faker.system.directoryPath(),
      state: "present",
      lastBackupAt: null,
    };
    const unmountedCloudFolder: FolderState = {
      folder: faker.system.directoryPath(),
      state: "missing",
    };

    expect(
      controllerReporting([dataFolder, unmountedCloudFolder]).folders(),
    ).toEqual({ localFolder: dataFolder, secondFolder: unmountedCloudFolder });
  });
});
