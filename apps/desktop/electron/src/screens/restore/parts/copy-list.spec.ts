import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import type { BackupCopyRow, CopyBlock } from "../values/copies.js";
import {
  COPIES_SHOWN_AT_FIRST,
  copyListOf,
  shownAtFirst,
} from "./copy-list.js";

const DAY = 86_400_000;
const folder = "/home/learner/OneDrive/Cauce";

const copyTaken = (
  daysAgo: number,
  profileId: string,
  blockedBy: CopyBlock | null = null,
): BackupCopyRow => {
  const takenAt = new Date(Date.now() - daysAgo * DAY).toISOString();
  return {
    copy: `${folder}/cauce-backup-${takenAt}`,
    readable: true,
    profileId,
    takenAt,
    reason: "daily",
    blockedBy,
  };
};

const unreadableCopy = (name: string): BackupCopyRow => ({
  copy: `${folder}/${name}`,
  readable: false,
});

describe("copyListOf", () => {
  it("should preselect the newest copy that can be restored", () => {
    const profileId = randomUUID();
    const fromNewerCauce = copyTaken(1, profileId, "made-by-newer-cauce");
    const restorable = copyTaken(2, profileId);

    const list = copyListOf([fromNewerCauce, restorable]);

    expect(list.preselected).toBe(restorable.copy);
    expect(list.ownProfile).toEqual([fromNewerCauce, restorable]);
  });

  it("should fold the copies of another profile apart", () => {
    const ownProfile = randomUUID();
    const ownCopy = copyTaken(3, ownProfile);
    const anotherProfilesCopy = copyTaken(4, randomUUID());

    const list = copyListOf([ownCopy, anotherProfilesCopy]);

    expect(list.ownProfile).toEqual([ownCopy]);
    expect(list.otherProfiles).toEqual([anotherProfilesCopy]);
  });

  it("should keep this computer's profile first when a newer copy is from another one", () => {
    const localProfile = randomUUID();
    const newerFromAnotherProfile = copyTaken(
      1,
      randomUUID(),
      "another-profile",
    );
    const localCopy = copyTaken(6, localProfile);

    const list = copyListOf([newerFromAnotherProfile, localCopy]);

    expect(list.ownProfile).toEqual([localCopy]);
    expect(list.otherProfiles).toEqual([newerFromAnotherProfile]);
    expect(list.preselected).toBe(localCopy.copy);
  });

  it("should list the copies that can't be read last", () => {
    const damaged = unreadableCopy("cauce-backup-damaged");
    const readable = copyTaken(5, randomUUID());

    const list = copyListOf([readable, damaged]);

    expect(list.ownProfile).toEqual([readable, damaged]);
  });

  it("should preselect nothing when no copy can be restored", () => {
    const list = copyListOf([
      copyTaken(2, randomUUID(), "unknown-version"),
      unreadableCopy("cauce-backup-without-envelope"),
    ]);

    expect(list.preselected).toBeNull();
    expect(list.allMadeByNewerCauce).toBe(false);
  });

  it("should tell when every copy was made by a newer Cauce", () => {
    const profileId = randomUUID();

    const list = copyListOf([
      copyTaken(1, profileId, "made-by-newer-cauce"),
      copyTaken(8, profileId, "made-by-newer-cauce"),
    ]);

    expect(list.allMadeByNewerCauce).toBe(true);
    expect(list.preselected).toBeNull();
  });

  it("should not claim a newer Cauce for a folder without copies", () => {
    expect(copyListOf([]).allMadeByNewerCauce).toBe(false);
  });
});

describe("shownAtFirst", () => {
  it("should show the newest copies and count the older ones", () => {
    const profileId = randomUUID();
    const copies = Array.from({ length: COPIES_SHOWN_AT_FIRST + 2 }, (_, day) =>
      copyTaken(day, profileId),
    );

    const { shown, older } = shownAtFirst(copies);

    expect(shown).toEqual(copies.slice(0, COPIES_SHOWN_AT_FIRST));
    expect(older).toBe(2);
  });

  it("should count no older copies when they all fit", () => {
    expect(shownAtFirst([copyTaken(1, randomUUID())]).older).toBe(0);
  });
});
