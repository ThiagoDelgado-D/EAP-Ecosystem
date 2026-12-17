import { Component, inject, OnInit, signal } from '@angular/core';
import { HostShell } from '../host-shell';

@Component({
  selector: 'app-recovery-key-reminder',
  standalone: true,
  templateUrl: './recovery-key-reminder.component.html',
})
export class RecoveryKeyReminderComponent implements OnInit {
  private readonly host = inject(HostShell);

  readonly pending = signal(false);
  readonly showing = signal(false);

  async ngOnInit(): Promise<void> {
    this.pending.set((await this.host.getRecoveryKeyStatus()) === 'pending');
  }

  async show(): Promise<void> {
    this.showing.set(true);
    try {
      const outcome = await this.host.showRecoveryKey();
      if (outcome === 'confirmed') {
        this.pending.set(false);
      }
    } finally {
      this.showing.set(false);
    }
  }
}
