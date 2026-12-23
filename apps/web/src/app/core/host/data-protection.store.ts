import { computed, inject, Injectable, signal } from '@angular/core';
import { BackupFoldersStore } from './backup-folders.store';
import { dataProtectionChecklistFor } from './data-protection';
import { RecoveryKeyStatusStore } from './recovery-key-status.store';

@Injectable({ providedIn: 'root' })
export class DataProtectionStore {
  private readonly recoveryKey = inject(RecoveryKeyStatusStore);
  private readonly backups = inject(BackupFoldersStore);

  readonly showingRecoveryKey = signal(false);
  readonly choosingFolder = this.backups.choosing;
  readonly checklist = computed(() =>
    this.backups.supported()
      ? dataProtectionChecklistFor(this.recoveryKey.status(), this.backups.folders())
      : null,
  );

  async load(): Promise<void> {
    await Promise.all([this.recoveryKey.load(), this.backups.load()]);
  }

  async showRecoveryKey(): Promise<void> {
    if (this.showingRecoveryKey()) return;
    this.showingRecoveryKey.set(true);
    try {
      await this.recoveryKey.show();
    } finally {
      this.showingRecoveryKey.set(false);
    }
  }

  async chooseSecondFolder(): Promise<void> {
    await this.backups.chooseSecondFolder();
  }
}
