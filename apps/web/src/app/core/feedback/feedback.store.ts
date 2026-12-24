import { computed, inject, Injectable, signal } from '@angular/core';
import { HostShell } from '@core/host/host-shell';
import { FEEDBACK_ADDRESS, feedbackDetails, feedbackEmail, type FeedbackContext } from './feedback';

@Injectable({ providedIn: 'root' })
export class FeedbackStore {
  private readonly host = inject(HostShell);
  private readonly context = signal<FeedbackContext | null>(null);
  private loading: Promise<void> | undefined;

  readonly email = computed(() => {
    const context = this.context();
    return context ? feedbackEmail(context) : null;
  });
  readonly details = computed(() => {
    const context = this.context();
    return context ? `To: ${FEEDBACK_ADDRESS}\n${feedbackDetails(context)}` : null;
  });

  load(): Promise<void> {
    this.loading ??= this.host
      .getHostFacts()
      .then(({ appVersion, system }) => this.context.set({ appVersion, system }));
    return this.loading;
  }
}
