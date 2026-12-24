import type { HostFacts } from 'desktop-channel';

export const FEEDBACK_ADDRESS = 'caucefeedback@gmail.com';

export const FEEDBACK_SUBJECT = 'Feedback about Cauce';

const FEEDBACK_PROMPT = "What happened, or what's your idea?";

export type FeedbackContext = Pick<HostFacts, 'appVersion' | 'system'>;

export function feedbackDetails({ appVersion, system }: FeedbackContext): string {
  return [`Cauce version: ${appVersion ?? 'unknown'}`, `System: ${system ?? 'unknown'}`].join(
    '\n',
  );
}

export function feedbackEmail(context: FeedbackContext): string {
  const body = `${FEEDBACK_PROMPT}\n\n\n---\n${feedbackDetails(context)}`;
  return `mailto:${FEEDBACK_ADDRESS}?subject=${encodeURIComponent(FEEDBACK_SUBJECT)}&body=${encodeURIComponent(body)}`;
}
