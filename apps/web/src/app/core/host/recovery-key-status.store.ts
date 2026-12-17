import { inject, Injectable, signal } from '@angular/core';
import type { RecoveryKeyOutcome, RecoveryKeyStatus } from 'desktop-channel';
import { HostShell } from './host-shell';

@Injectable({ providedIn: 'root' })
export class RecoveryKeyStatusStore {
  private readonly host = inject(HostShell);
  private loading: Promise<void> | undefined;

  readonly status = signal<RecoveryKeyStatus | null>(null);

  load(): Promise<void> {
    this.loading ??= this.host.getRecoveryKeyStatus().then((status) => this.status.set(status));
    return this.loading;
  }

  show(): Promise<RecoveryKeyOutcome> {
    return this.settle(this.host.showRecoveryKey());
  }

  test(): Promise<RecoveryKeyOutcome> {
    return this.settle(this.host.testRecoveryKey());
  }

  replace(): Promise<RecoveryKeyOutcome> {
    return this.settle(this.host.replaceRecoveryKey());
  }

  private async settle(asking: Promise<RecoveryKeyOutcome>): Promise<RecoveryKeyOutcome> {
    const outcome = await asking;
    if (outcome === 'confirmed') {
      this.status.set('confirmed');
    }
    return outcome;
  }
}
