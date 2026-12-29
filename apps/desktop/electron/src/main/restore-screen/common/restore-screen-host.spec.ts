import { describe, expect, it } from "vitest";
import type { RestoreScreenStart } from "../../../screens/restore/values/start.js";
import type { ReadableBackupCopy } from "../../restore/index.js";
import {
  RestoreScreenRequestRefusedError,
  restoreScreenHost,
} from "./restore-screen-host.js";
import { FakeCopyLister } from "./testing/fake-copy-lister.js";
import { FakeCopyOpener } from "./testing/fake-copy-opener.js";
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
  profileId?: string | null;
}

const hostWith = (
  start: RestoreScreenStart,
  {
    unlocker = new FakeDatabaseUnlocker({ unlocked: true, databaseKey }),
    lister = new FakeCopyLister(),
    folderPicker = new FakeFolderPicker(null),
    opener = new FakeCopyOpener(),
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
});
