import { faker } from "@faker-js/faker";
import { BackupQueue } from "./backup-queue.js";

const settleLater = <Result>(result: Result): Promise<Result> =>
  new Promise((resolve) => setTimeout(() => resolve(result), 5));

describe("BackupQueue", () => {
  it("answers with what each backup returned", async () => {
    const queue = new BackupQueue();
    const backupFolder = faker.system.directoryPath();

    await expect(queue.run(() => settleLater(backupFolder))).resolves.toBe(
      backupFolder,
    );
  });

  it("starts a backup only once the previous one has finished", async () => {
    const queue = new BackupQueue();
    const timeline: string[] = [];
    const backUp = (reason: string) => async () => {
      timeline.push(`${reason} started`);
      await settleLater(reason);
      timeline.push(`${reason} finished`);
    };

    await Promise.all([
      queue.run(backUp("daily")),
      queue.run(backUp("before migrating")),
      queue.run(backUp("new recovery key")),
    ]);

    expect(timeline).toEqual([
      "daily started",
      "daily finished",
      "before migrating started",
      "before migrating finished",
      "new recovery key started",
      "new recovery key finished",
    ]);
  });

  it("keeps going after a backup fails", async () => {
    const queue = new BackupQueue();
    const diskFull = new Error("ENOSPC: no space left on device");

    const failed = queue.run(() => Promise.reject(diskFull));
    const next = queue.run(() => settleLater("written"));

    await expect(failed).rejects.toBe(diskFull);
    await expect(next).resolves.toBe("written");
  });
});
