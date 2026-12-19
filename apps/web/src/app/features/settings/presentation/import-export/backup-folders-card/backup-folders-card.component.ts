import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import type { BackupFolderState } from '@core/host/backup-folders';
import { BackupFoldersStore } from '@core/host/backup-folders.store';

export const CHOICE_MESSAGES = {
  added: 'Backups will also go to this folder.',
  changed: 'Backups now go to the new folder.',
  kept: 'Backups keep going to this folder.',
  unavailable: "Cauce couldn't open the folder dialog. Try again.",
  notSaved: "Cauce couldn't save the folder you chose. Backups keep going where they did.",
} as const;

interface FolderRow {
  label: string;
  folder: BackupFolderState | null;
  missingDetail: string;
  emptyDetail: string;
}

@Component({
  selector: 'app-backup-folders-card',
  standalone: true,
  imports: [DatePipe],
  templateUrl: './backup-folders-card.component.html',
})
export class BackupFoldersCardComponent {
  private readonly backups = inject(BackupFoldersStore);

  readonly folders = this.backups.folders;
  readonly unreadable = this.backups.unreadable;
  readonly choosing = this.backups.choosing;
  readonly hasSecondFolder = computed(() => this.folders()?.secondFolder != null);
  readonly rows = computed<FolderRow[]>(() => {
    const folders = this.folders();
    if (!folders) return [];
    return [
      {
        label: 'This computer',
        folder: folders.localFolder,
        missingDetail: "Cauce can't find this folder.",
        emptyDetail: 'No backup yet. Cauce makes the first one within the hour.',
      },
      {
        label: 'Second folder',
        folder: folders.secondFolder,
        missingDetail:
          "Cauce can't find it, so backups only go to this computer. Connect the drive, or choose another folder.",
        emptyDetail: 'No backup here yet. The next daily backup goes here too.',
      },
    ];
  });
  readonly done = signal<string | null>(null);

  async choose(): Promise<void> {
    const previousFolder = this.secondFolderPath();
    this.done.set(null);
    const choice = await this.backups.chooseSecondFolder();
    if (choice.chosen) {
      this.done.set(this.messageAfterChoosing(previousFolder));
    } else if (choice.reason === 'unavailable') {
      this.done.set(CHOICE_MESSAGES.unavailable);
    } else if (choice.reason === 'not-saved') {
      this.done.set(CHOICE_MESSAGES.notSaved);
    }
  }

  retry(): Promise<void> {
    return this.backups.refresh();
  }

  private secondFolderPath(): string | null {
    return this.folders()?.secondFolder?.folder ?? null;
  }

  private messageAfterChoosing(previousFolder: string | null): string {
    if (previousFolder === null) return CHOICE_MESSAGES.added;
    if (previousFolder === this.secondFolderPath()) return CHOICE_MESSAGES.kept;
    return CHOICE_MESSAGES.changed;
  }
}
