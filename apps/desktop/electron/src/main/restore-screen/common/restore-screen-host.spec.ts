import { describe, expect, it } from "vitest";
import type { RestoreScreenStart } from "../../../screens/restore/values/start.js";
import { buildBackupEnvelope, type BackupDetails } from "backup-envelope";
import type {
  ReadableBackupCopy,
  RecoveredBackup,
} from "../../restore/index.js";
import type { CopyOpening } from "./copy-opener.port.js";
import {
  RestoreScreenRequestRefusedError,
  restoreScreenHost,
} from "./restore-screen-host.js";
import { FakeCopyLister } from "./testing/fake-copy-lister.js";
import { FakeCopyOpener } from "./testing/fake-copy-opener.js";
import { FakeCopyPlacer } from "./testing/fake-copy-placer.js";
import { FakeDatabaseUnlocker } from "./testing/fake-database-unlocker.js";
import { FakeFolderPicker } from "./testing/fake-folder-picker.js";
import {
  fakeReadRecoveryKey,
  fakeRecoveryKeyFor,
} from "./testing/fake-recovery-key-reading.js";

const savedWords =
  "letter advice cage absurd amount doctor acoustic avoid letter advice cage above".split(
    " ",
  );
const otherWords =
  "zoo zone youth wrist wrap worth world word wolf witness wire winter".split(
    " ",
  );
const databaseKey = crypto.randomUUID().replaceAll("-", "");

const localProfile = crypto.randomUUID();

interface HostParts {
  unlocker?: FakeDatabaseUnlocker;
  lister?: FakeCopyLister;
  folderPicker?: FakeFolderPicker;
  opener?: FakeCopyOpener;
  placer?: FakeCopyPlacer;
  profileId?: string | null;
}

const hostWith = (
  start: RestoreScreenStart,
  {
    unlocker = new FakeDatabaseUnlocker({ unlocked: true, databaseKey }),
    lister = new FakeCopyLister(),
    folderPicker = new FakeFolderPicker(null),
    opener = new FakeCopyOpener(),
    placer = new FakeCopyPlacer(),
    profileId = localProfile,
  }: HostParts = {},
) =>
  restoreScreenHost(
    {
      readRecoveryKey: fakeReadRecoveryKey(savedWords),
      unlocker,
      lister,
      folderPicker,
      opener,
      placer,
    },
    { start, profileId },
  );

const restoreStart: RestoreScreenStart = {
  step: "restore",
  noCopyOnThisComputer: false,
  suggestedFolder: null,
};

const aCopyIn = (
  folder: string,
  overrides: Partial<ReadableBackupCopy> = {},
): ReadableBackupCopy => ({
  backup: `${folder}/cauce-backup-${crypto.randomUUID()}`,
  readable: true,
  profileId: localProfile,
  takenAt: new Date().toISOString(),
  reason: { type: "daily" },
  schema: "known",
  ...overrides,
});

const unlockStart: RestoreScreenStart = {
  step: "unlock",
  cause: { type: "key-missing" },
  suggestedFolder: null,
};

const afterPendingWork = (): Promise<"still waiting"> =>
  new Promise((resolve) => setTimeout(() => resolve("still waiting"), 0));

describe("restoreScreenHost", () => {
  it("should open the screen on unlocking when the key can't be read", async () => {
    const start: RestoreScreenStart = {
      step: "unlock",
      cause: { type: "key-unreadable" },
      suggestedFolder: null,
    };

    await expect(hostWith(start).screen.getStart()).resolves.toEqual(start);
  });

  it("should open the screen on restoring when this computer has no copy of the key", async () => {
    const start: RestoreScreenStart = {
      step: "restore",
      noCopyOnThisComputer: true,
      suggestedFolder: "/home/learner/Dropbox/Cauce",
    };

    await expect(hostWith(start).screen.getStart()).resolves.toEqual(start);
  });

  it("should end with quitting when the learner quits", async () => {
    const host = hostWith(unlockStart);

    await host.screen.quit();

    await expect(host.ended).resolves.toEqual({ type: "quit" });
  });

  it("should not end before the learner does anything", async () => {
    const host = hostWith(unlockStart);

    await expect(Promise.race([host.ended, afterPendingWork()])).resolves.toBe(
      "still waiting",
    );
  });

  describe("unlock", () => {
    it("should end with the database key once the words unlock the database", async () => {
      const unlocker = new FakeDatabaseUnlocker({
        unlocked: true,
        databaseKey,
      });
      const host = hostWith(unlockStart, { unlocker });

      await expect(host.screen.unlock(savedWords)).resolves.toEqual({
        unlocked: true,
      });
      await expect(host.ended).resolves.toEqual({
        type: "unlocked",
        databaseKey,
      });
      expect(unlocker.triedKeys).toEqual([fakeRecoveryKeyFor(savedWords)]);
    });

    it.each([
      ["words that don't read as a recovery key", otherWords],
      ["something that isn't a list of words", savedWords.join(" ")],
      ["a list with something other than words", [...savedWords.slice(1), 7]],
    ])("should refuse %s without trying to unlock", async (_, typed) => {
      const unlocker = new FakeDatabaseUnlocker({
        unlocked: true,
        databaseKey,
      });
      const host = hostWith(unlockStart, { unlocker });

      await expect(host.screen.unlock(typed)).resolves.toEqual({
        unlocked: false,
        problem: "words-unreadable",
      });
      expect(unlocker.triedKeys).toEqual([]);
    });

    it.each([
      "words-rejected",
      "no-copy-on-this-computer",
      "keystore-not-saved",
    ] as const)("should say %s and keep the screen open", async (problem) => {
      const host = hostWith(unlockStart, {
        unlocker: new FakeDatabaseUnlocker({ unlocked: false, problem }),
      });

      await expect(host.screen.unlock(savedWords)).resolves.toEqual({
        unlocked: false,
        problem,
      });
      await expect(
        Promise.race([host.ended, afterPendingWork()]),
      ).resolves.toBe("still waiting");
    });
  });

  describe("listCopies", () => {
    const folder = "/home/learner/OneDrive/Cauce";

    it("should list each copy with what blocks it, if anything", async () => {
      const usable = aCopyIn(folder);
      const fromNewerCauce = aCopyIn(folder, { schema: "newer" });
      const ofUnknownVersion = aCopyIn(folder, { schema: "unknown" });
      const ofAnotherProfile = aCopyIn(folder, {
        profileId: crypto.randomUUID(),
      });
      const damaged = {
        backup: `${folder}/cauce-backup-damaged`,
        readable: false as const,
      };
      const lister = new FakeCopyLister({
        [folder]: [
          usable,
          fromNewerCauce,
          ofUnknownVersion,
          ofAnotherProfile,
          damaged,
        ],
      });

      const listing = await hostWith(restoreStart, {
        lister,
      }).screen.listCopies(folder);

      expect(listing).toEqual({
        listed: true,
        folder,
        copies: [
          {
            copy: usable.backup,
            readable: true,
            profileId: usable.profileId,
            takenAt: usable.takenAt,
            reason: "daily",
            blockedBy: null,
          },
          expect.objectContaining({
            copy: fromNewerCauce.backup,
            blockedBy: "made-by-newer-cauce",
          }),
          expect.objectContaining({
            copy: ofUnknownVersion.backup,
            blockedBy: "unknown-version",
          }),
          expect.objectContaining({
            copy: ofAnotherProfile.backup,
            blockedBy: "another-profile",
          }),
          { copy: damaged.backup, readable: false },
        ],
      });
    });

    it("should block no profile when this computer has none yet", async () => {
      const copyOfAnyProfile = aCopyIn(folder, {
        profileId: crypto.randomUUID(),
      });
      const lister = new FakeCopyLister({ [folder]: [copyOfAnyProfile] });

      const listing = await hostWith(restoreStart, {
        lister,
        profileId: null,
      }).screen.listCopies(folder);

      expect(listing).toEqual(
        expect.objectContaining({
          copies: [expect.objectContaining({ blockedBy: null })],
        }),
      );
    });

    it("should say restoring isn't available when this Cauce can't tell versions apart", async () => {
      const lister = new FakeCopyLister({}, false);

      await expect(
        hostWith(restoreStart, { lister }).screen.listCopies(folder),
      ).resolves.toEqual({ listed: false, problem: "restore-unavailable" });
    });

    it("should refuse a folder that isn't text", async () => {
      await expect(
        hostWith(restoreStart).screen.listCopies(["/"]),
      ).rejects.toBeInstanceOf(RestoreScreenRequestRefusedError);
    });
  });

  describe("pickFolder", () => {
    it("should list the copies in the folder the learner picks", async () => {
      const picked = "/media/learner/USB/Cauce";
      const copy = aCopyIn(picked);
      const host = hostWith(restoreStart, {
        lister: new FakeCopyLister({ [picked]: [copy] }),
        folderPicker: new FakeFolderPicker(picked),
      });

      await expect(host.screen.pickFolder()).resolves.toEqual(
        expect.objectContaining({
          listed: true,
          folder: picked,
          copies: [expect.objectContaining({ copy: copy.backup })],
        }),
      );
    });

    it("should list nothing when the learner closes the dialog", async () => {
      const host = hostWith(restoreStart, {
        folderPicker: new FakeFolderPicker(null),
      });

      await expect(host.screen.pickFolder()).resolves.toBeNull();
    });
  });

  describe("openDetails", () => {
    const folder = "/home/learner/Google Drive/Cauce";
    const lastActivityAt = new Date().toISOString();

    const detailsMadeOn = (computerName: string | null): BackupDetails => ({
      appVersion: "1.0.0",
      operatingSystem: "linux",
      computerName,
      resources: 31,
      focusSessions: 88,
      learningPaths: 2,
      lastActivityAt,
    });

    const recoveredCopy = (): RecoveredBackup => ({
      databaseKey,
      envelope: buildBackupEnvelope({
        profileId: localProfile,
        recoveryKeyFingerprint: crypto.randomUUID().replaceAll("-", ""),
        schemaMigration: `Baseline${Date.now()}`,
        takenAt: new Date(),
        reason: { type: "daily" },
        databaseChecksum: crypto.randomUUID().replaceAll("-", "").repeat(2),
        details: {
          cipher: "aes-256-gcm",
          nonce: crypto.randomUUID(),
          ciphertext: crypto.randomUUID(),
          tag: crypto.randomUUID(),
        },
      }),
    });

    const openedOn = (computerName: string | null): CopyOpening => ({
      opened: true,
      details: detailsMadeOn(computerName),
      recovered: recoveredCopy(),
    });

    const listedHost = async (
      copies: ReadableBackupCopy[],
      opener: FakeCopyOpener,
    ) => {
      const host = hostWith(restoreStart, {
        lister: new FakeCopyLister({ [folder]: copies }),
        opener,
      });
      await host.screen.listCopies(folder);
      return host;
    };

    it("should open the chosen copy's details and name the other computers its words open", async () => {
      const chosen = aCopyIn(folder);
      const fromTheLaptop = aCopyIn(folder);
      const fromTheDesktop = aCopyIn(folder);
      const opener = new FakeCopyOpener({
        [chosen.backup]: openedOn("Mateo's laptop"),
        [fromTheLaptop.backup]: openedOn("Mateo's laptop"),
        [fromTheDesktop.backup]: openedOn("Mateo's desktop"),
      });
      const host = await listedHost(
        [chosen, fromTheLaptop, fromTheDesktop],
        opener,
      );

      await expect(
        host.screen.openDetails(chosen.backup, savedWords),
      ).resolves.toEqual({
        opened: true,
        details: detailsMadeOn("Mateo's laptop"),
        otherComputerNames: ["Mateo's desktop"],
      });
    });

    it("should name no other computer for copies the words don't open or that name none", async () => {
      const chosen = aCopyIn(folder);
      const unnamed = aCopyIn(folder);
      const damaged = aCopyIn(folder);
      const opener = new FakeCopyOpener({
        [chosen.backup]: openedOn("Sofía's notebook"),
        [unnamed.backup]: openedOn(null),
      });
      const host = await listedHost([chosen, unnamed, damaged], opener);

      await expect(
        host.screen.openDetails(chosen.backup, savedWords),
      ).resolves.toEqual(expect.objectContaining({ otherComputerNames: [] }));
    });

    it("should refuse words that don't read as a recovery key without opening anything", async () => {
      const chosen = aCopyIn(folder);
      const opener = new FakeCopyOpener({
        [chosen.backup]: openedOn("Ana's laptop"),
      });
      const host = await listedHost([chosen], opener);

      await expect(
        host.screen.openDetails(chosen.backup, otherWords),
      ).resolves.toEqual({
        opened: false,
        problem: "words-unreadable",
      });
      expect(opener.openedCopies).toEqual([]);
    });

    it.each(["words-rejected", "copy-damaged"] as const)(
      "should pass on that the copy is %s",
      async (problem) => {
        const chosen = aCopyIn(folder);
        const opener = new FakeCopyOpener({
          [chosen.backup]: { opened: false, problem },
        });
        const host = await listedHost([chosen], opener);

        await expect(
          host.screen.openDetails(chosen.backup, savedWords),
        ).resolves.toEqual({
          opened: false,
          problem,
        });
      },
    );

    it.each([
      ["a copy it never listed", `${folder}/cauce-backup-elsewhere`],
      ["something that isn't a path", 42],
    ])("should refuse %s", async (_, copy) => {
      const host = await listedHost([aCopyIn(folder)], new FakeCopyOpener());

      await expect(
        host.screen.openDetails(copy, savedWords),
      ).rejects.toBeInstanceOf(RestoreScreenRequestRefusedError);
    });

    it("should refuse a copy that was listed as blocked", async () => {
      const fromNewerCauce = aCopyIn(folder, { schema: "newer" });
      const opener = new FakeCopyOpener();
      const host = await listedHost([fromNewerCauce], opener);

      await expect(
        host.screen.openDetails(fromNewerCauce.backup, savedWords),
      ).rejects.toBeInstanceOf(RestoreScreenRequestRefusedError);
      expect(opener.openedCopies).toEqual([]);
    });
  });

  describe("restore", () => {
    const folder = "/media/learner/Backup drive/Cauce";
    const copyDatabaseKey = crypto.randomUUID().replaceAll("-", "");

    const recoveredFrom = (): RecoveredBackup => ({
      databaseKey: copyDatabaseKey,
      envelope: buildBackupEnvelope({
        profileId: localProfile,
        recoveryKeyFingerprint: crypto.randomUUID().replaceAll("-", ""),
        schemaMigration: `Baseline${Date.now()}`,
        takenAt: new Date(),
        reason: { type: "before-migrating", fromSchema: "A1", toSchema: "B2" },
        databaseChecksum: crypto.randomUUID().replaceAll("-", "").repeat(2),
        details: {
          cipher: "aes-256-gcm",
          nonce: crypto.randomUUID(),
          ciphertext: crypto.randomUUID(),
          tag: crypto.randomUUID(),
        },
      }),
    });

    const openedHost = async (placer: FakeCopyPlacer) => {
      const opened = aCopyIn(folder);
      const recovered = recoveredFrom();
      const host = hostWith(restoreStart, {
        lister: new FakeCopyLister({ [folder]: [opened] }),
        opener: new FakeCopyOpener({
          [opened.backup]: {
            opened: true,
            details: {
              appVersion: "1.0.0",
              operatingSystem: "darwin",
              computerName: "Valentina's laptop",
              resources: 12,
              focusSessions: 40,
              learningPaths: 1,
              lastActivityAt: null,
            },
            recovered,
          },
        }),
        placer,
      });
      await host.screen.listCopies(folder);
      await host.screen.openDetails(opened.backup, savedWords);
      return { host, opened, recovered };
    };

    it("should put the opened copy in place with its key and end with that key", async () => {
      const placer = new FakeCopyPlacer();
      const { host, opened, recovered } = await openedHost(placer);

      await expect(host.screen.restore(opened.backup)).resolves.toEqual({
        restored: true,
        keyKept: true,
      });
      expect(placer.placedCopies).toEqual([{ copy: opened.backup, recovered }]);
      await expect(host.ended).resolves.toEqual({
        type: "restored",
        databaseKey: copyDatabaseKey,
      });
    });

    it("should tell the screen the keystore didn't keep the copy's key", async () => {
      const { host, opened } = await openedHost(
        new FakeCopyPlacer({ placed: true, keyKept: false }),
      );

      await expect(host.screen.restore(opened.backup)).resolves.toEqual({
        restored: true,
        keyKept: false,
      });
    });

    it.each([
      "copy-damaged",
      "made-by-newer-cauce",
      "not-placed",
      "restore-unavailable",
    ] as const)(
      "should say the copy wasn't restored when it's %s and keep the screen open",
      async (problem) => {
        const { host, opened } = await openedHost(
          new FakeCopyPlacer({ placed: false, problem }),
        );

        await expect(host.screen.restore(opened.backup)).resolves.toEqual({
          restored: false,
          problem,
        });
        await expect(
          Promise.race([host.ended, afterPendingWork()]),
        ).resolves.toBe("still waiting");
      },
    );

    it("should refuse a listed copy whose details weren't opened", async () => {
      const notOpened = aCopyIn(folder);
      const placer = new FakeCopyPlacer();
      const host = hostWith(restoreStart, {
        lister: new FakeCopyLister({ [folder]: [notOpened] }),
        placer,
      });
      await host.screen.listCopies(folder);

      await expect(
        host.screen.restore(notOpened.backup),
      ).rejects.toBeInstanceOf(RestoreScreenRequestRefusedError);
      expect(placer.placedCopies).toEqual([]);
    });

    it("should forget the opened copy once a folder is listed again", async () => {
      const placer = new FakeCopyPlacer();
      const { host, opened } = await openedHost(placer);
      await host.screen.listCopies(folder);

      await expect(host.screen.restore(opened.backup)).rejects.toBeInstanceOf(
        RestoreScreenRequestRefusedError,
      );
      expect(placer.placedCopies).toEqual([]);
    });

    it("should refuse something that isn't a path", async () => {
      const { host } = await openedHost(new FakeCopyPlacer());

      await expect(host.screen.restore({ copy: "/" })).rejects.toBeInstanceOf(
        RestoreScreenRequestRefusedError,
      );
    });
  });
});
