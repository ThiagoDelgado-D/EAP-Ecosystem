import { formatDate } from '@angular/common';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { NameStepComponent, type FoundBackups } from './name-step.component';

const SIGNED_IN_NAME = 'Ada';
const TYPED_NAME = 'Grace';
const LEARNER_EMAIL = 'ada@cauce.study';

describe('NameStepComponent', () => {
  let fixture: ComponentFixture<NameStepComponent>;
  let component: NameStepComponent;

  beforeEach(() => {
    fixture = TestBed.createComponent(NameStepComponent);
    component = fixture.componentInstance;
  });

  const buttonReading = (text: string): HTMLButtonElement | undefined =>
    [...(fixture.nativeElement as HTMLElement).querySelectorAll('button')].find(
      (button) => button.textContent?.trim() === text,
    );

  const restoreLink = () => buttonReading('Restore a backup instead');

  const foundBackupsButton = () => buttonReading('Restore a backup');

  const pageText = (): string =>
    (fixture.nativeElement as HTMLElement).textContent?.replaceAll(/\s+/g, ' ') ?? '';

  const showFoundBackups = (foundBackups: FoundBackups): void => {
    fixture.componentRef.setInput('firstLaunch', true);
    fixture.componentRef.setInput('foundBackups', foundBackups);
    fixture.detectChanges();
  };

  const foundIn = (folderName: string, count: number): FoundBackups => ({
    found: true,
    folderName,
    count,
    newestTakenAt: new Date().toISOString(),
  });

  test('starts from the name the learner signed in with', () => {
    fixture.componentRef.setInput('initialName', SIGNED_IN_NAME);
    fixture.detectChanges();

    expect(component.nameValue()).toBe(SIGNED_IN_NAME);
  });

  test('sends the typed name without surrounding spaces', () => {
    const nameSubmit = vi.fn();
    component.nameSubmit.subscribe(nameSubmit);

    component.nameValue.set(`  ${TYPED_NAME}  `);
    component.submit();

    expect(nameSubmit).toHaveBeenCalledWith({ firstName: TYPED_NAME, lastName: null });
  });

  test("doesn't continue with a blank name, and says what's missing", () => {
    const nameSubmit = vi.fn();
    component.nameSubmit.subscribe(nameSubmit);

    component.nameValue.set('   ');
    component.submit();
    fixture.detectChanges();

    expect(nameSubmit).not.toHaveBeenCalled();
    expect(fixture.nativeElement.querySelector('#first-name-missing').textContent).toContain(
      'Enter your first name.',
    );
  });

  test("doesn't send the name twice while the profile is being created", () => {
    const nameSubmit = vi.fn();
    component.nameSubmit.subscribe(nameSubmit);
    fixture.componentRef.setInput('loading', true);

    component.nameValue.set(TYPED_NAME);
    component.submit();

    expect(nameSubmit).not.toHaveBeenCalled();
  });

  test('asks for an optional last name instead of the email on a first launch', () => {
    fixture.componentRef.setInput('firstLaunch', true);
    fixture.componentRef.setInput('email', LEARNER_EMAIL);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('#last-name-input')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('#email-input')).toBeNull();
  });

  test('offers restoring a backup instead on a first launch', () => {
    const restoreInstead = vi.fn();
    component.restoreInstead.subscribe(restoreInstead);
    fixture.componentRef.setInput('firstLaunch', true);
    fixture.detectChanges();

    restoreLink()!.click();

    expect(restoreInstead).toHaveBeenCalledOnce();
  });

  test("doesn't offer restoring a backup once the learner signed in", () => {
    fixture.componentRef.setInput('initialName', SIGNED_IN_NAME);
    fixture.detectChanges();

    expect(restoreLink()).toBeUndefined();
  });

  test("doesn't offer restoring a backup while the profile is being created", () => {
    fixture.componentRef.setInput('firstLaunch', true);
    fixture.componentRef.setInput('loading', true);
    fixture.detectChanges();

    expect(restoreLink()!.disabled).toBe(true);
  });

  test('says how many backups the cloud folder holds and when the newest was taken', () => {
    const inOneDrive = foundIn('OneDrive', 3);

    showFoundBackups(inOneDrive);

    expect(pageText()).toContain('We found 3 backups in OneDrive');
    expect(pageText()).toContain(
      `Newest from ${formatDate(inOneDrive.newestTakenAt, 'MMM d, y, h:mm a', 'en-US')}`,
    );
  });

  test('speaks of a single backup when the cloud folder holds only one', () => {
    showFoundBackups(foundIn('Google Drive', 1));

    expect(pageText()).toContain('We found 1 backup in Google Drive');
  });

  test('asks to restore from the backups found in the cloud folder', () => {
    const restoreInstead = vi.fn();
    component.restoreInstead.subscribe(restoreInstead);
    showFoundBackups(foundIn('OneDrive - Personal', 5));

    foundBackupsButton()!.click();

    expect(restoreInstead).toHaveBeenCalledOnce();
  });

  test('offers the found backups instead of the way to restore from any folder', () => {
    showFoundBackups(foundIn('OneDrive', 2));

    expect(foundBackupsButton()).toBeDefined();
    expect(restoreLink()).toBeUndefined();
    expect(pageText()).toContain('Or start fresh');
  });

  test("doesn't offer the found backups while the profile is being created", () => {
    fixture.componentRef.setInput('loading', true);
    showFoundBackups(foundIn('Google Drive', 4));

    expect(foundBackupsButton()!.disabled).toBe(true);
  });

  test('shows no found backups when the cloud folder holds none', () => {
    fixture.componentRef.setInput('firstLaunch', true);
    fixture.detectChanges();

    expect(foundBackupsButton()).toBeUndefined();
    expect(pageText()).not.toContain('Or start fresh');
  });

  test('sends the last name without surrounding spaces when there is one', () => {
    const nameSubmit = vi.fn();
    component.nameSubmit.subscribe(nameSubmit);

    component.nameValue.set('Soledad');
    component.lastNameValue.set('  Núñez ');
    component.submit();

    expect(nameSubmit).toHaveBeenCalledWith({ firstName: 'Soledad', lastName: 'Núñez' });
  });

  test("shows why the profile couldn't be created", () => {
    const unavailable = "Couldn't create your profile. Try again.";
    fixture.componentRef.setInput('error', unavailable);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[role="alert"]').textContent).toContain(
      unavailable,
    );
  });

  test('shows the email the learner signed in with', () => {
    fixture.componentRef.setInput('email', LEARNER_EMAIL);
    fixture.detectChanges();

    const emailInput: HTMLInputElement = fixture.nativeElement.querySelector('#email-input');
    expect(emailInput.value).toBe(LEARNER_EMAIL);
    expect(emailInput.readOnly).toBe(true);
  });
});
