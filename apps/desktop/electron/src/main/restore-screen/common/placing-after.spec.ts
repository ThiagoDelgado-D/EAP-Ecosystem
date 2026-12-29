import { describe, expect, it } from "vitest";
import { buildBackupEnvelope } from "backup-envelope";
import type { RecoveredBackup } from "../../restore/index.js";
import { placingAfter } from "./placing-after.js";
import { FakeCopyPlacer } from "./testing/fake-copy-placer.js";

const randomHex = () => crypto.randomUUID().replaceAll("-", "");

const recoveredCopy = (): RecoveredBackup => ({
  databaseKey: randomHex(),
  envelope: buildBackupEnvelope({
    profileId: crypto.randomUUID(),
    recoveryKeyFingerprint: randomHex(),
    schemaMigration: `AddStudyGoals${Date.now()}`,
    takenAt: new Date(),
    reason: { type: "daily" },
    databaseChecksum: randomHex().repeat(2),
    details: {
      cipher: "aes-256-gcm",
      nonce: crypto.randomUUID(),
      ciphertext: crypto.randomUUID(),
      tag: crypto.randomUUID(),
    },
  }),
});

describe("placingAfter", () => {
  it("should finish the step before it places the copy", async () => {
    const placer = new FakeCopyPlacer();
    const placedWhenTheStepEnded: number[] = [];
    const stopTheApi = () => {
      placedWhenTheStepEnded.push(placer.placedCopies.length);
      return Promise.resolve();
    };
    const copy =
      "/home/learner/OneDrive/Cauce/cauce-backup-from-the-old-laptop";
    const recovered = recoveredCopy();

    await placingAfter(stopTheApi, placer).place(copy, recovered);

    expect(placedWhenTheStepEnded).toEqual([0]);
    expect(placer.placedCopies).toEqual([{ copy, recovered }]);
  });

  it("should give back what placing the copy answered", async () => {
    const refusal = { placed: false, problem: "made-by-newer-cauce" } as const;
    const placer = new FakeCopyPlacer(refusal);

    const placing = await placingAfter(() => Promise.resolve(), placer).place(
      "/media/learner/USB/Cauce/cauce-backup-before-the-update",
      recoveredCopy(),
    );

    expect(placing).toEqual(refusal);
  });
});
