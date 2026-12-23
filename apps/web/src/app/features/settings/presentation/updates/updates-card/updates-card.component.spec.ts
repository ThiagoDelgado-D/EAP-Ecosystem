import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { WhatsNewStore } from '@core/whats-new/whats-new.store';
import type { ReleaseNotes } from '@core/whats-new/whats-new';
import { FIRST_RELEASE, INSTALLED_RELEASE } from '@core/whats-new/whats-new.fixtures';
import { UpdatesCardComponent } from './updates-card.component';

function render(installedVersion: string | null, installedNotes: readonly ReleaseNotes[]) {
  const whatsNew = {
    installedVersion: signal(installedVersion),
    installedNotes: signal(installedNotes),
    showInstalled: vi.fn().mockResolvedValue(undefined),
  };
  TestBed.configureTestingModule({
    imports: [UpdatesCardComponent],
    providers: [{ provide: WhatsNewStore, useValue: whatsNew }],
  });
  const fixture = TestBed.createComponent(UpdatesCardComponent);
  fixture.detectChanges();
  return { element: fixture.nativeElement as HTMLElement, whatsNew };
}

const whatsNewButton = (element: HTMLElement) =>
  [...element.querySelectorAll('button')].find((button) =>
    button.textContent?.includes("What's new"),
  );

describe('UpdatesCardComponent', () => {
  test('names the version on this computer', () => {
    const { element } = render(INSTALLED_RELEASE.version, [INSTALLED_RELEASE]);

    expect(element.textContent).toContain(`Cauce ${INSTALLED_RELEASE.version}`);
  });

  test("opens what's new for the installed version", () => {
    const { element, whatsNew } = render(INSTALLED_RELEASE.version, [
      INSTALLED_RELEASE,
      FIRST_RELEASE,
    ]);

    whatsNewButton(element)!.click();

    expect(whatsNew.showInstalled).toHaveBeenCalledOnce();
  });

  test('offers no notes for a version that has none', () => {
    const { element } = render(INSTALLED_RELEASE.version, []);

    expect(whatsNewButton(element)).toBeUndefined();
  });

  test('shows nothing where the host has no installed version', () => {
    const { element } = render(null, []);

    expect(element.textContent?.trim()).toBe('');
  });
});
