import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FEEDBACK_ADDRESS, feedbackDetails, feedbackEmail } from '@core/feedback/feedback';
import { FeedbackStore } from '@core/feedback/feedback.store';
import { EVERYTHING_SUPPORTED } from '@core/host/host.fixtures';
import { FeedbackCardComponent } from './feedback-card.component';

const readyEmail = feedbackEmail(EVERYTHING_SUPPORTED);
const readyDetails = `To: ${FEEDBACK_ADDRESS}\n${feedbackDetails(EVERYTHING_SUPPORTED)}`;

function render(email: string | null, details: string | null) {
  const feedback = {
    email: signal(email),
    details: signal(details),
    load: vi.fn().mockResolvedValue(undefined),
  };
  TestBed.configureTestingModule({
    imports: [FeedbackCardComponent],
    providers: [{ provide: FeedbackStore, useValue: feedback }],
  });
  const fixture = TestBed.createComponent(FeedbackCardComponent);
  fixture.detectChanges();
  return { fixture, element: fixture.nativeElement as HTMLElement, feedback };
}

const emailLink = (element: HTMLElement) =>
  element.querySelector<HTMLAnchorElement>('a[href^="mailto:"]');

const copyButton = (element: HTMLElement) =>
  [...element.querySelectorAll('button')].find((button) =>
    button.textContent?.includes('Copy details'),
  );

describe('FeedbackCardComponent', () => {
  let writeText: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
  });

  test('loads what the email needs', () => {
    const { feedback } = render(readyEmail, readyDetails);

    expect(feedback.load).toHaveBeenCalledOnce();
  });

  test('opens the email the store wrote', () => {
    const { element } = render(readyEmail, readyDetails);

    expect(emailLink(element)?.getAttribute('href')).toBe(readyEmail);
  });

  test('offers no buttons before the email is ready', () => {
    const { element } = render(null, null);

    expect(emailLink(element)).toBeNull();
    expect(copyButton(element)).toBeUndefined();
  });

  test('shows the address for learners without an email app', () => {
    const { element } = render(null, null);

    expect(element.textContent).toContain(FEEDBACK_ADDRESS);
  });

  test('copies the address and the details', () => {
    const { element } = render(readyEmail, readyDetails);

    copyButton(element)!.click();

    expect(writeText).toHaveBeenCalledWith(readyDetails);
  });

  test('says when the details were copied', async () => {
    const { fixture, element } = render(readyEmail, readyDetails);

    await fixture.componentInstance.copyDetails();
    fixture.detectChanges();

    expect(element.textContent).toContain('Copied');
  });

  test('keeps offering the copy when the clipboard refuses', async () => {
    writeText.mockRejectedValue(new DOMException('Write permission denied.', 'NotAllowedError'));
    const { fixture, element } = render(readyEmail, readyDetails);

    await fixture.componentInstance.copyDetails();
    fixture.detectChanges();

    expect(copyButton(element)).toBeDefined();
  });
});
