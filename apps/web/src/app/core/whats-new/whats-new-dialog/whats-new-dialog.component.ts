import { Component, computed, inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import type { ReleaseNotes } from '../whats-new';

export interface WhatsNewDialogData {
  installedVersion: string;
  notes: readonly ReleaseNotes[];
  afterUpdate: boolean;
}

@Component({
  selector: 'app-whats-new-dialog',
  standalone: true,
  templateUrl: './whats-new-dialog.component.html',
})
export class WhatsNewDialogComponent {
  private readonly dialogRef = inject(MatDialogRef<WhatsNewDialogComponent>);
  readonly data = inject<WhatsNewDialogData>(MAT_DIALOG_DATA);

  readonly eyebrow = computed(() =>
    this.data.afterUpdate
      ? `Updated to ${this.data.installedVersion}`
      : `Cauce ${this.data.installedVersion}`,
  );

  close(): void {
    this.dialogRef.close();
  }
}
