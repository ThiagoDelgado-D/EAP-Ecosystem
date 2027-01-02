import { Component, inject, OnInit } from '@angular/core';
import { BackupFoldersStore } from '@core/host/backup-folders.store';
import { BackupFoldersCardComponent } from './backup-folders-card/backup-folders-card.component';

@Component({
  selector: 'app-import-export',
  standalone: true,
  imports: [BackupFoldersCardComponent],
  template: `
    <div>
      @if (backups.supported()) {
        <app-backup-folders-card />
      } @else {
        <div class="rounded-xl border border-line-soft bg-surface-raised p-8 text-center">
          <p class="text-sm text-ink-faint">Coming soon</p>
        </div>
      }
    </div>
  `,
})
export class ImportExportComponent implements OnInit {
  readonly backups = inject(BackupFoldersStore);

  ngOnInit(): Promise<void> {
    return this.backups.loadCurrent();
  }
}
