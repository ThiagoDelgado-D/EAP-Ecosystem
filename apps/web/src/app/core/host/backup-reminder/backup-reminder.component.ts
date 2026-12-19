import { DatePipe } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BackupFoldersStore } from '../backup-folders.store';

@Component({
  selector: 'app-backup-reminder',
  standalone: true,
  imports: [DatePipe, RouterLink],
  templateUrl: './backup-reminder.component.html',
})
export class BackupReminderComponent implements OnInit {
  private readonly backups = inject(BackupFoldersStore);

  readonly reminder = this.backups.reminder;
  readonly choosing = this.backups.choosing;
  readonly dismissed = signal(false);

  ngOnInit(): Promise<void> {
    return this.backups.load();
  }

  async choose(): Promise<void> {
    await this.backups.chooseSecondFolder();
  }

  dismiss(): void {
    this.dismissed.set(true);
  }
}
