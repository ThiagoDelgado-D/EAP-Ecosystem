import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { RecoveryKeyStatusStore } from '../recovery-key-status.store';

@Component({
  selector: 'app-recovery-key-reminder',
  standalone: true,
  templateUrl: './recovery-key-reminder.component.html',
})
export class RecoveryKeyReminderComponent implements OnInit {
  private readonly recoveryKey = inject(RecoveryKeyStatusStore);

  readonly pending = computed(() => this.recoveryKey.status() === 'pending');
  readonly showing = signal(false);

  ngOnInit(): Promise<void> {
    return this.recoveryKey.load();
  }

  async show(): Promise<void> {
    this.showing.set(true);
    try {
      await this.recoveryKey.show();
    } finally {
      this.showing.set(false);
    }
  }
}
