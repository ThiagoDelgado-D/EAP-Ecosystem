import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { INSTALLED_RELEASE, SKIPPED_RELEASE } from '../whats-new.fixtures';
import { WhatsNewDialogComponent, type WhatsNewDialogData } from './whats-new-dialog.component';

function render(data: WhatsNewDialogData) {
  const dialogRef = { close: vi.fn() };
  TestBed.configureTestingModule({
    imports: [WhatsNewDialogComponent],
    providers: [
      { provide: MAT_DIALOG_DATA, useValue: data },
      { provide: MatDialogRef, useValue: dialogRef },
    ],
  });
  const fixture = TestBed.createComponent(WhatsNewDialogComponent);
  fixture.detectChanges();
  return { element: fixture.nativeElement as HTMLElement, dialogRef };
}

const buttonNamed = (element: HTMLElement, name: string) =>
  [...element.querySelectorAll('button')].find(
    (button) => button.textContent?.trim() === name || button.ariaLabel === name,
  )!;

describe('WhatsNewDialogComponent', () => {
  const afterUpdate: WhatsNewDialogData = {
    installedVersion: INSTALLED_RELEASE.version,
    notes: [INSTALLED_RELEASE, SKIPPED_RELEASE],
    afterUpdate: true,
  };

  test('names the version the app was updated to', () => {
    const { element } = render(afterUpdate);

    expect(element.textContent).toContain(`Updated to ${INSTALLED_RELEASE.version}`);
  });

  test('shows each release with its title, version and points, in the order given', () => {
    const { element } = render(afterUpdate);

    const releases = [...element.querySelectorAll('article')];
    expect(releases.map((release) => release.querySelector('h3')?.textContent)).toEqual([
      expect.stringContaining(INSTALLED_RELEASE.title),
      expect.stringContaining(SKIPPED_RELEASE.title),
    ]);
    expect(releases[0]!.textContent).toContain(INSTALLED_RELEASE.version);
    expect(releases[1]!.textContent).toContain(SKIPPED_RELEASE.points[0]);
  });

  test('says where to read it again after an update', () => {
    const { element } = render(afterUpdate);

    expect(element.textContent).toContain('You can read this again in Settings.');
  });

  test('names the installed version without that hint when opened from Settings', () => {
    const { element } = render({ ...afterUpdate, afterUpdate: false });

    expect(element.textContent).toContain(`Cauce ${INSTALLED_RELEASE.version}`);
    expect(element.textContent).not.toContain('Updated to');
    expect(element.textContent).not.toContain('read this again');
  });

  test('puts the initial focus on its button, so Enter closes it', () => {
    const { element } = render(afterUpdate);

    expect(buttonNamed(element, 'Got it').hasAttribute('cdkFocusInitial')).toBe(true);
  });

  test('closes from its button and from the close icon', () => {
    const { element, dialogRef } = render(afterUpdate);

    buttonNamed(element, 'Got it').click();
    buttonNamed(element, "Close what's new").click();

    expect(dialogRef.close).toHaveBeenCalledTimes(2);
  });
});
