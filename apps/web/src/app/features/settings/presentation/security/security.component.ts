import { Component, inject, OnInit } from '@angular/core';
import { RecoveryKeyStatusStore } from '@core/host/recovery-key-status.store';
import { RecoveryKeyCardComponent } from './recovery-key-card/recovery-key-card.component';

@Component({
  selector: 'app-security',
  standalone: true,
  imports: [RecoveryKeyCardComponent],
  template: `
    <div>
      @if (recoveryKey.status(); as status) {
        @if (status !== 'none') {
          <app-recovery-key-card />
        } @else {
          <div class="rounded-xl border border-line-soft bg-surface-raised p-8 text-center">
            <p class="text-sm text-ink-faint">Coming soon</p>
          </div>
        }
      }
    </div>
  `,
})
export class SecurityComponent implements OnInit {
  readonly recoveryKey = inject(RecoveryKeyStatusStore);

  ngOnInit(): Promise<void> {
    return this.recoveryKey.load();
  }
}
