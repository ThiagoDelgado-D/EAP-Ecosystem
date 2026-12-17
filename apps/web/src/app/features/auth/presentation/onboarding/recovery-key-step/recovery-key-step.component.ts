import { Component, input, output } from '@angular/core';

export type RecoveryKeyStepState = 'waiting' | 'closed';

@Component({
  selector: 'app-recovery-key-step',
  standalone: true,
  templateUrl: './recovery-key-step.component.html',
})
export class RecoveryKeyStepComponent {
  readonly state = input.required<RecoveryKeyStepState>();
  readonly firstName = input('');
  readonly show = output<void>();
}
