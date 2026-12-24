import { Component, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { FEEDBACK_ADDRESS } from '@core/feedback/feedback';
import { FeedbackStore } from '@core/feedback/feedback.store';

const COPIED_FOR_MS = 2000;

@Component({
  selector: 'app-feedback-card',
  standalone: true,
  templateUrl: './feedback-card.component.html',
})
export class FeedbackCardComponent implements OnInit, OnDestroy {
  private readonly feedback = inject(FeedbackStore);
  private copiedTimeout: ReturnType<typeof setTimeout> | undefined;

  readonly address = FEEDBACK_ADDRESS;
  readonly email = this.feedback.email;
  readonly copied = signal(false);

  ngOnInit(): Promise<void> {
    return this.feedback.load();
  }

  ngOnDestroy(): void {
    clearTimeout(this.copiedTimeout);
  }

  copyDetails(): Promise<void> {
    const details = this.feedback.details();
    if (!details) return Promise.resolve();
    return navigator.clipboard
      .writeText(details)
      .then(() => {
        this.copied.set(true);
        clearTimeout(this.copiedTimeout);
        this.copiedTimeout = setTimeout(() => this.copied.set(false), COPIED_FOR_MS);
      })
      .catch(() => this.copied.set(false));
  }
}
