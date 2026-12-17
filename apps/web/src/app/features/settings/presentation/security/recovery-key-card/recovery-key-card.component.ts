import { Component, inject, signal } from '@angular/core';
import type { RecoveryKeyOutcome } from 'desktop-channel';
import { RecoveryKeyStatusStore } from '@core/host/recovery-key-status.store';

type CardAction = 'show' | 'test' | 'replace';

const DONE_MESSAGES: Record<CardAction, string> = {
  show: 'Your recovery key is saved.',
  test: 'Your recovery key works.',
  replace: 'Your new recovery key is saved. The old words no longer open your data.',
};

@Component({
  selector: 'app-recovery-key-card',
  standalone: true,
  templateUrl: './recovery-key-card.component.html',
})
export class RecoveryKeyCardComponent {
  private readonly recoveryKey = inject(RecoveryKeyStatusStore);

  readonly status = this.recoveryKey.status;
  readonly busy = signal(false);
  readonly done = signal<string | null>(null);

  show(): Promise<void> {
    return this.run('show', () => this.recoveryKey.show());
  }

  test(): Promise<void> {
    return this.run('test', () => this.recoveryKey.test());
  }

  replace(): Promise<void> {
    return this.run('replace', () => this.recoveryKey.replace());
  }

  private async run(action: CardAction, ask: () => Promise<RecoveryKeyOutcome>): Promise<void> {
    this.busy.set(true);
    this.done.set(null);
    try {
      if ((await ask()) === 'confirmed') {
        this.done.set(DONE_MESSAGES[action]);
      }
    } finally {
      this.busy.set(false);
    }
  }
}
