import { existsSync } from "node:fs";
import type EncryptedSqlite from "better-sqlite3-multiple-ciphers";
import {
  appliedSchemaMigration,
  backupContentsOf,
  localProfileIdOf,
} from "./backup-contents.js";
import type { BackupDetails } from "./backup-details.js";
import type { BackupReason } from "./backup-envelope.js";
import {
  clearInterruptedBackups,
  listBackups,
  pruneBackups,
} from "./backup-folder.js";
import { BackupQueue } from "./backup-queue.js";
import { BackupFolderMissingError, writeBackup } from "./backup-writer.js";

export interface BackupPlaces {
  localFolder: string;
  secondFolder: string | null;
  wrappedKeyFile: string;
  appVersion: string;
  computerName: string | null;
}

export interface BackupSource {
  database: EncryptedSqlite.Database;
  databaseKey: string;
}

export type FolderBackup =
  | { folder: string; outcome: "written"; path: string; pruned: string[] }
  | { folder: string; outcome: "missing" }
  | { folder: string; outcome: "failed"; reason: string };

export type BackupRun =
  | { outcome: "no-profile" }
  | { outcome: "taken"; takenAt: Date; folders: FolderBackup[] };

export type FolderState =
  | { folder: string; state: "missing" }
  | { folder: string; state: "present"; lastBackupAt: string | null };

interface BackupOfOneMoment {
  profileId: string;
  schemaMigration: string;
  reason: BackupReason;
  details: BackupDetails;
  takenAt: Date;
}

const newestOf = (moments: string[]): string | null =>
  moments.reduce<string | null>(
    (newest, moment) =>
      newest === null || Date.parse(moment) > Date.parse(newest)
        ? moment
        : newest,
    null,
  );

export class BackupService {
  constructor(
    private readonly source: BackupSource,
    private readonly places: BackupPlaces,
    private readonly now: () => Date = () => new Date(),
    private readonly queue: BackupQueue = new BackupQueue(),
  ) {}

  backUp(reason: BackupReason): Promise<BackupRun> {
    return this.queue.run(() => this.backUpNow(reason));
  }

  lastBackups(): FolderState[] {
    const profileId = localProfileIdOf(this.source.database);
    return this.folders().map((folder) => {
      if (!existsSync(folder)) return { folder, state: "missing" };
      const takenAt = profileId
        ? listBackups(folder, profileId).map(
            (backup) => backup.envelope.takenAt,
          )
        : [];
      return { folder, state: "present", lastBackupAt: newestOf(takenAt) };
    });
  }

  private folders(): string[] {
    if (this.places.secondFolder === null) return [this.places.localFolder];
    return [this.places.localFolder, this.places.secondFolder];
  }

  private detailsNow(): BackupDetails {
    const contents = backupContentsOf(this.source.database);
    return {
      appVersion: this.places.appVersion,
      operatingSystem: process.platform,
      computerName: this.places.computerName,
      resources: contents.resources,
      focusSessions: contents.focusSessions,
      learningPaths: contents.learningPaths,
      lastActivityAt: contents.lastActivityAt,
    };
  }

  private clearInterruptedLocalBackups(): void {
    if (!existsSync(this.places.localFolder)) return;
    clearInterruptedBackups(this.places.localFolder);
  }

  private async backUpNow(reason: BackupReason): Promise<BackupRun> {
    const profileId = localProfileIdOf(this.source.database);
    if (!profileId) return { outcome: "no-profile" };

    const moment: BackupOfOneMoment = {
      profileId,
      schemaMigration: appliedSchemaMigration(this.source.database),
      reason,
      details: this.detailsNow(),
      takenAt: this.now(),
    };
    this.clearInterruptedLocalBackups();
    const folders: FolderBackup[] = [];
    for (const folder of this.folders()) {
      folders.push(await this.backUpInto(folder, moment));
    }
    return { outcome: "taken", takenAt: moment.takenAt, folders };
  }

  private async backUpInto(
    folder: string,
    moment: BackupOfOneMoment,
  ): Promise<FolderBackup> {
    try {
      const written = await writeBackup({
        database: this.source.database,
        databaseKey: this.source.databaseKey,
        wrappedKeyFile: this.places.wrappedKeyFile,
        folder,
        profileId: moment.profileId,
        schemaMigration: moment.schemaMigration,
        reason: moment.reason,
        details: moment.details,
        takenAt: moment.takenAt,
      });
      const pruned = pruneBackups(folder, moment.profileId);
      return { folder, outcome: "written", path: written.path, pruned };
    } catch (error) {
      if (error instanceof BackupFolderMissingError) {
        return { folder, outcome: "missing" };
      }
      const reason = error instanceof Error ? error.message : String(error);
      return { folder, outcome: "failed", reason };
    }
  }
}
