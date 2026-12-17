import { TestBed } from '@angular/core/testing';
import { RecoveryKeyStepComponent, type RecoveryKeyStepState } from './recovery-key-step.component';

describe('RecoveryKeyStepComponent', () => {
  function render(state: RecoveryKeyStepState) {
    const fixture = TestBed.createComponent(RecoveryKeyStepComponent);
    fixture.componentRef.setInput('state', state);
    fixture.componentRef.setInput('firstName', 'Débora');
    fixture.detectChanges();
    return fixture;
  }

  test('says it waits for the recovery key window', () => {
    const fixture = render('waiting');

    expect(fixture.nativeElement.textContent).toContain('Waiting for your recovery key');
    expect(fixture.nativeElement.textContent).toContain('Welcome, Débora');
  });

  test('offers the same words again once the window is closed', () => {
    const fixture = render('closed');

    expect(fixture.nativeElement.textContent).toContain("Your recovery key isn't saved yet");
    expect(fixture.nativeElement.textContent).toContain('Show my recovery key');
  });

  test.each<[RecoveryKeyStepState, string]>([
    ['waiting', 'Bring the window to the front'],
    ['closed', 'Show my recovery key'],
  ])('asks to show the key from the %s state', (state, buttonText) => {
    const fixture = render(state);
    const shown = vi.fn();
    fixture.componentInstance.show.subscribe(shown);

    const button = [...fixture.nativeElement.querySelectorAll('button')].find(
      (candidate: HTMLButtonElement) => candidate.textContent?.includes(buttonText),
    ) as HTMLButtonElement;
    button.click();

    expect(shown).toHaveBeenCalledOnce();
  });
});
