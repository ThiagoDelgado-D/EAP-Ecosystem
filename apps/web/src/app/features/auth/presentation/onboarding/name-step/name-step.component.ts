import { Component, computed, input, linkedSignal, output, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import type { SuggestedBackups } from 'desktop-channel';
import { MODULE_CARDS } from '../module-cards';

export interface LearnerName {
  firstName: string;
  lastName: string | null;
}

export type FoundBackups = Extract<SuggestedBackups, { found: true }>;

@Component({
  selector: 'app-name-step',
  standalone: true,
  imports: [FormsModule, DatePipe],
  templateUrl: './name-step.component.html',
})
export class NameStepComponent {
  readonly initialName = input('');
  readonly email = input('');
  readonly firstLaunch = input(false);
  readonly loading = input(false);
  readonly error = input<string | null>(null);
  readonly foundBackups = input<FoundBackups | null>(null);
  readonly nameSubmit = output<LearnerName>();
  readonly restoreInstead = output<void>();

  readonly modules = MODULE_CARDS;
  readonly nameValue = linkedSignal(() => this.initialName());
  readonly lastNameValue = signal('');
  readonly isValid = computed(() => this.nameValue().trim().length > 0);
  readonly nameMissing = signal(false);

  submit(): void {
    if (this.loading()) return;
    if (!this.isValid()) {
      this.nameMissing.set(true);
      return;
    }
    this.nameMissing.set(false);
    this.nameSubmit.emit({
      firstName: this.nameValue().trim(),
      lastName: this.lastNameValue().trim() || null,
    });
  }
}
