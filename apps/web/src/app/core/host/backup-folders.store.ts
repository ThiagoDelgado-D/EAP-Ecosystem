import { computed, inject, Injectable, signal } from '@angular/core';
import type { SecondBackupFolderChoice } from 'desktop-channel';
import { backupReminderFor, type BackupFolders } from './backup-folders';
import { BackupFoldersHttp } from './backup-folders-http';
import { HostShell } from './host-shell';

const ALREADY_CHOOSING: SecondBackupFolderChoice = { chosen: false, reason: 'cancelled' };

@Injectable({ providedIn: 'root' })
export class BackupFoldersStore {
  private readonly host = inject(HostShell);
  private readonly api = inject(BackupFoldersHttp);
  private loading: Promise<void> | undefined;

  readonly supported = signal(false);
  readonly folders = signal<BackupFolders | null>(null);
  readonly unreadable = signal(false);
  readonly choosing = signal(false);
  readonly reminder = computed(() => {
    const folders = this.folders();
    return folders ? backupReminderFor(folders, new Date()) : null;
  });

  load(): Promise<void> {
    this.loading ??= this.loadOnce();
    return this.loading;
  }

  async loadCurrent(): Promise<void> {
    if (!this.loading) return this.load();
    await this.loading;
    await this.refresh();
  }

  async refresh(): Promise<void> {
    if (!this.supported()) return;
    try {
      this.folders.set(await this.api.folders());
      this.unreadable.set(false);
    } catch {
      this.unreadable.set(true);
    }
  }

  async chooseSecondFolder(): Promise<SecondBackupFolderChoice> {
    if (this.choosing()) return ALREADY_CHOOSING;
    this.choosing.set(true);
    try {
      const choice = await this.host.chooseSecondBackupFolder();
      if (choice.chosen) await this.refresh();
      return choice;
    } finally {
      this.choosing.set(false);
    }
  }

  private async loadOnce(): Promise<void> {
    const facts = await this.host.getHostFacts();
    this.supported.set(facts.backups);
    await this.refresh();
  }
}
