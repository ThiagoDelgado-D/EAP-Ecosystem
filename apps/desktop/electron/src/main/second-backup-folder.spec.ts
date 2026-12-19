import {
  mkdirSync,
  mkdtempSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, sep } from "node:path";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
  type Mock,
} from "vitest";
import {
  readSecondBackupFolder,
  secondBackupFolderChooser,
  suggestedCloudFolder,
} from "./second-backup-folder.js";

describe("second backup folder", () => {
  let dataFolder: string;
  let settingsFile: string;
  let host: {
    pickFolder: Mock<
      (suggested: string | undefined) => Promise<string | undefined>
    >;
    confirmFolder: Mock<
      (folder: string, replacing: string | null) => Promise<boolean>
    >;
    handToApi: Mock<(folder: string) => void>;
  };

  beforeEach(() => {
    dataFolder = mkdtempSync(join(tmpdir(), "cauce-data-"));
    settingsFile = join(dataFolder, "backup-settings.json");
    host = {
      pickFolder: vi.fn(),
      confirmFolder: vi.fn(),
      handToApi: vi.fn(),
    };
  });

  afterEach(() => {
    rmSync(dataFolder, { recursive: true, force: true });
  });

  const chooseWith = (suggested?: string) =>
    secondBackupFolderChooser(settingsFile, host, () => suggested)();

  describe("readSecondBackupFolder", () => {
    it("has no second folder before the learner chose one", () => {
      expect(readSecondBackupFolder(settingsFile)).toBeNull();
    });

    it("has no second folder when the setting can't be read", () => {
      writeFileSync(settingsFile, "{ not json");

      expect(readSecondBackupFolder(settingsFile)).toBeNull();
    });
  });

  describe("secondBackupFolderChooser", () => {
    it("keeps the folder the learner picked and confirmed, and hands it to the API", async () => {
      const pickedOneDriveFolder = join(dataFolder, "OneDrive", "Cauce");
      host.pickFolder.mockResolvedValue(pickedOneDriveFolder);
      host.confirmFolder.mockResolvedValue(true);

      const choice = await chooseWith();

      expect(choice).toEqual({ chosen: true });
      expect(readSecondBackupFolder(settingsFile)).toBe(pickedOneDriveFolder);
      expect(host.handToApi).toHaveBeenCalledWith(pickedOneDriveFolder);
    });

    it("opens the dialog at a cloud folder it found when there is no second folder yet", async () => {
      const foundGoogleDrive = join(dataFolder, "Google Drive");
      host.pickFolder.mockResolvedValue(undefined);

      await chooseWith(foundGoogleDrive);

      expect(host.pickFolder).toHaveBeenCalledWith(foundGoogleDrive);
    });

    it("asks to confirm replacing the folder it backs up to now", async () => {
      const currentFolder = join(dataFolder, "Dropbox", "Cauce");
      const newFolder = join(dataFolder, "OneDrive", "Cauce");
      host.pickFolder.mockResolvedValue(currentFolder);
      host.confirmFolder.mockResolvedValue(true);
      await chooseWith();
      host.pickFolder.mockResolvedValue(newFolder);

      await chooseWith(join(dataFolder, "Google Drive"));

      expect(host.pickFolder).toHaveBeenLastCalledWith(currentFolder);
      expect(host.confirmFolder).toHaveBeenLastCalledWith(
        newFolder,
        currentFolder,
      );
      expect(readSecondBackupFolder(settingsFile)).toBe(newFolder);
    });

    it.each([
      ["as it was saved", (folder: string) => folder],
      ["with a trailing separator", (folder: string) => `${folder}${sep}`],
    ])(
      "keeps backing up without asking when the learner picks the folder it backs up to now, %s",
      async (_spelling, pickedAgain) => {
        const currentFolder = join(dataFolder, "Nextcloud", "Cauce");
        host.pickFolder.mockResolvedValue(currentFolder);
        host.confirmFolder.mockResolvedValue(true);
        await chooseWith();
        host.confirmFolder.mockClear();
        host.handToApi.mockClear();
        host.pickFolder.mockResolvedValue(pickedAgain(currentFolder));

        const choice = await chooseWith();

        expect(choice).toEqual({ chosen: true });
        expect(host.confirmFolder).not.toHaveBeenCalled();
        expect(host.handToApi).not.toHaveBeenCalled();
        expect(readSecondBackupFolder(settingsFile)).toBe(currentFolder);
      },
    );

    it("changes nothing when the learner closes the folder dialog", async () => {
      host.pickFolder.mockResolvedValue(undefined);

      const choice = await chooseWith();

      expect(choice).toEqual({ chosen: false, reason: "cancelled" });
      expect(host.confirmFolder).not.toHaveBeenCalled();
      expect(host.handToApi).not.toHaveBeenCalled();
    });

    it("changes nothing when the learner doesn't confirm the folder", async () => {
      host.pickFolder.mockResolvedValue(join(dataFolder, "USB stick"));
      host.confirmFolder.mockResolvedValue(false);

      const choice = await chooseWith();

      expect(choice).toEqual({ chosen: false, reason: "cancelled" });
      expect(readSecondBackupFolder(settingsFile)).toBeNull();
      expect(host.handToApi).not.toHaveBeenCalled();
    });

    it("says it's unavailable when the folder dialog fails", async () => {
      host.pickFolder.mockRejectedValue(new Error("no display"));

      const choice = await chooseWith();

      expect(choice).toEqual({ chosen: false, reason: "unavailable" });
    });

    it("says it's unavailable when the confirmation fails", async () => {
      host.pickFolder.mockResolvedValue(join(dataFolder, "Box"));
      host.confirmFolder.mockRejectedValue(new Error("window closed"));

      const choice = await chooseWith();

      expect(choice).toEqual({ chosen: false, reason: "unavailable" });
      expect(host.handToApi).not.toHaveBeenCalled();
    });

    it("says the folder wasn't saved when keeping it fails after the learner confirmed it", async () => {
      mkdirSync(settingsFile);
      host.pickFolder.mockResolvedValue(join(dataFolder, "pCloud Drive"));
      host.confirmFolder.mockResolvedValue(true);

      const choice = await chooseWith();

      expect(choice).toEqual({ chosen: false, reason: "not-saved" });
      expect(host.handToApi).not.toHaveBeenCalled();
    });

    it("says the folder wasn't saved when handing it to the API fails", async () => {
      host.pickFolder.mockResolvedValue(join(dataFolder, "MEGA"));
      host.confirmFolder.mockResolvedValue(true);
      host.handToApi.mockImplementation(() => {
        throw new Error("the API has exited");
      });

      const choice = await chooseWith();

      expect(choice).toEqual({ chosen: false, reason: "not-saved" });
    });

    it.skipIf(process.platform === "win32")(
      "keeps the setting readable only by its owner",
      async () => {
        host.pickFolder.mockResolvedValue(join(dataFolder, "Nextcloud"));
        host.confirmFolder.mockResolvedValue(true);

        await chooseWith();

        expect(statSync(settingsFile).mode & 0o777).toBe(0o600);
      },
    );
  });

  describe("suggestedCloudFolder", () => {
    it("suggests the OneDrive folder Windows points to", () => {
      const oneDrive = join(dataFolder, "OneDrive - Personal");
      mkdirSync(oneDrive);

      expect(suggestedCloudFolder({ OneDrive: oneDrive }, dataFolder)).toBe(
        oneDrive,
      );
    });

    it("suggests a Google Drive folder in the home folder", () => {
      const googleDrive = join(dataFolder, "Google Drive");
      mkdirSync(googleDrive);

      expect(suggestedCloudFolder({}, dataFolder)).toBe(googleDrive);
    });

    it("suggests nothing when no cloud folder is there", () => {
      const missingOneDrive = join(dataFolder, "OneDrive - Work");

      expect(
        suggestedCloudFolder({ OneDrive: missingOneDrive }, dataFolder),
      ).toBeUndefined();
    });
  });
});
