import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { HostShell } from '@core/host/host-shell';
import { AuthStore } from '@features/auth/application/auth.store';
import { OPTIONAL_MODULES } from '@features/auth/domain/auth.model';
import { AuthHttpService } from '@features/auth/infrastructure/auth-http.service';
import { IntakeHttpService } from '@features/auth/infrastructure/intake-http.service';
import { OnboardingHttpService } from '@features/auth/infrastructure/onboarding-http.service';
import {
  LONG_SESSIONS_GOAL_MINUTES,
  examPrepAnswers,
  examPrepSetup,
} from '@features/auth/infrastructure/mocks/intake.fixture';
import { learner } from '@features/recommendation/application/mocks/learner.fixture';
import { ApiError, NETWORK_ERROR } from '@core/errors/api-error';
import { ERROR_MESSAGES } from '@core/errors/error-messages';
import { OnboardingComponent } from './onboarding.component';

const LEARNER_NAME = 'Ada';
const LEARNER_ANSWER = { firstName: LEARNER_NAME, lastName: null };
const OFFLINE_STATUS = 0;

describe('OnboardingComponent', () => {
  const intakeService = { previewSetup: vi.fn() };
  const onboardingService = { completeOnboarding: vi.fn() };
  const host = {
    createProfile: vi.fn(),
    showRecoveryKey: vi.fn(),
    restoreFromBackup: vi.fn(),
    findSuggestedBackups: vi.fn(),
  };
  const authHttp = { refresh: vi.fn() };
  const onboardedLearner = learner(LEARNER_NAME);
  let component: OnboardingComponent;
  let navigate: ReturnType<typeof vi.spyOn>;

  async function answerIntake(): Promise<void> {
    await component.onNameSubmit(LEARNER_ANSWER);
    component.onGoalsSubmit(examPrepAnswers.goals);
    await component.onStyleSubmit([examPrepAnswers.studyStyle]);
  }

  beforeEach(() => {
    vi.resetAllMocks();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: IntakeHttpService, useValue: intakeService },
        { provide: OnboardingHttpService, useValue: onboardingService },
        { provide: HostShell, useValue: host },
        { provide: AuthHttpService, useValue: authHttp },
      ],
    });
    TestBed.inject(AuthStore).setSession(learner(LEARNER_NAME), crypto.randomUUID());
    navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    component = TestBed.createComponent(OnboardingComponent).componentInstance;
  });

  test("doesn't look for backups once the learner signed in", () => {
    expect(host.findSuggestedBackups).not.toHaveBeenCalled();
    expect(component.offeredBackups()).toBeNull();
  });

  test('starts from the name and email the learner signed in with', () => {
    const signedIn = TestBed.inject(AuthStore).currentUser()!;

    expect(component.firstName()).toBe(signedIn.firstName);
    expect(component.email).toBe(signedIn.email);
  });

  test('previews the setup composed from the answers', async () => {
    intakeService.previewSetup.mockResolvedValue(examPrepSetup);

    await answerIntake();

    expect(intakeService.previewSetup).toHaveBeenCalledWith(examPrepAnswers);
    expect(component.setup()).toEqual(examPrepSetup);
    expect(component.step()).toBe('setup');
  });

  test('stays on the study style with the reason when the preview fails', async () => {
    intakeService.previewSetup.mockRejectedValue(
      new ApiError(NETWORK_ERROR, OFFLINE_STATUS, undefined),
    );

    await answerIntake();

    expect(component.step()).toBe('style');
    expect(component.error()).toBe(ERROR_MESSAGES[NETWORK_ERROR]);
  });

  test('completes onboarding with the answers and the setup the learner confirmed', async () => {
    intakeService.previewSetup.mockResolvedValue(examPrepSetup);
    onboardingService.completeOnboarding.mockResolvedValue(onboardedLearner);
    await answerIntake();

    await component.onSetupConfirm({
      enabledModules: examPrepSetup.enabledModules,
      weeklyGoalMinutes: LONG_SESSIONS_GOAL_MINUTES,
    });

    expect(onboardingService.completeOnboarding).toHaveBeenCalledWith({
      firstName: LEARNER_NAME,
      enabledModules: examPrepSetup.enabledModules,
      intake: examPrepAnswers,
      weeklyGoalMinutes: LONG_SESSIONS_GOAL_MINUTES,
    });
    expect(TestBed.inject(AuthStore).currentUser()).toEqual(onboardedLearner);
    expect(navigate).toHaveBeenCalledWith(['/dashboard']);
  });

  test('completes onboarding with every module on when the learner skips the intake', async () => {
    onboardingService.completeOnboarding.mockResolvedValue(onboardedLearner);
    await component.onNameSubmit(LEARNER_ANSWER);

    await component.onSkip();

    expect(onboardingService.completeOnboarding).toHaveBeenCalledWith({
      firstName: LEARNER_NAME,
      enabledModules: [...OPTIONAL_MODULES],
    });
    expect(navigate).toHaveBeenCalledWith(['/dashboard']);
  });

  test('keeps the confirmed setup on screen when completing fails', async () => {
    intakeService.previewSetup.mockResolvedValue(examPrepSetup);
    onboardingService.completeOnboarding.mockRejectedValue(
      new ApiError(NETWORK_ERROR, OFFLINE_STATUS, undefined),
    );
    await answerIntake();

    await component.onSetupConfirm({
      enabledModules: examPrepSetup.enabledModules,
      weeklyGoalMinutes: LONG_SESSIONS_GOAL_MINUTES,
    });

    expect(component.step()).toBe('setup');
    expect(component.error()).toBe(ERROR_MESSAGES[NETWORK_ERROR]);
    expect(navigate).not.toHaveBeenCalled();
  });

  test('clears an error when the learner moves to another step', async () => {
    intakeService.previewSetup.mockRejectedValue(
      new ApiError(NETWORK_ERROR, OFFLINE_STATUS, undefined),
    );
    await answerIntake();

    component.goTo('goals');

    expect(component.error()).toBeNull();
  });

  test("doesn't create a profile for a learner who already has a session", async () => {
    await component.onNameSubmit(LEARNER_ANSWER);

    expect(host.createProfile).not.toHaveBeenCalled();
    expect(component.step()).toBe('goals');
  });

  describe('on the first launch of the desktop app', () => {
    const newcomer = { firstName: 'Joaquín', lastName: 'Müller' };

    beforeEach(() => {
      TestBed.inject(AuthStore).clearSession();
      host.findSuggestedBackups.mockResolvedValue({ found: false });
      component = TestBed.createComponent(OnboardingComponent).componentInstance;
    });

    test('creates the profile, opens its session, shows the recovery key and moves on to the goals', async () => {
      const firstSession = { user: learner(newcomer.firstName), accessToken: crypto.randomUUID() };
      host.createProfile.mockResolvedValue({ created: true });
      host.showRecoveryKey.mockResolvedValue('confirmed');
      authHttp.refresh.mockResolvedValue(firstSession);

      await component.onNameSubmit(newcomer);

      expect(host.createProfile).toHaveBeenCalledWith(newcomer);
      expect(TestBed.inject(AuthStore).accessToken()).toBe(firstSession.accessToken);
      expect(host.showRecoveryKey).toHaveBeenCalledOnce();
      expect(component.firstLaunch()).toBe(false);
      expect(component.recoveryKey()).toBeNull();
      expect(component.step()).toBe('goals');
    });

    test('waits on the recovery key while its window is open', async () => {
      host.createProfile.mockResolvedValue({ created: true });
      authHttp.refresh.mockResolvedValue({
        user: learner(newcomer.firstName),
        accessToken: crypto.randomUUID(),
      });
      host.showRecoveryKey.mockReturnValue(new Promise(() => undefined));

      void component.onNameSubmit(newcomer);
      await vi.waitFor(() => expect(host.showRecoveryKey).toHaveBeenCalled());

      expect(component.recoveryKey()).toBe('waiting');
      expect(component.loading()).toBe(false);
    });

    test('moves on to the goals when the learner leaves the recovery key for later', async () => {
      host.createProfile.mockResolvedValue({ created: true });
      authHttp.refresh.mockResolvedValue({
        user: learner('Renata'),
        accessToken: crypto.randomUUID(),
      });
      host.showRecoveryKey.mockResolvedValue('later');

      await component.onNameSubmit({ firstName: 'Renata', lastName: null });

      expect(component.recoveryKey()).toBeNull();
      expect(component.step()).toBe('goals');
    });

    test('offers the recovery key again when its window is closed, until it ends', async () => {
      host.createProfile.mockResolvedValue({ created: true });
      authHttp.refresh.mockResolvedValue({
        user: learner('Ignacio'),
        accessToken: crypto.randomUUID(),
      });
      host.showRecoveryKey.mockResolvedValueOnce('closed').mockResolvedValueOnce('confirmed');

      await component.onNameSubmit({ firstName: 'Ignacio', lastName: 'Ávila' });
      expect(component.recoveryKey()).toBe('closed');
      expect(component.step()).toBe('name');

      await component.showRecoveryKey();

      expect(component.recoveryKey()).toBeNull();
      expect(component.step()).toBe('goals');
    });

    test('offers the recovery key again when the shell fails to show it', async () => {
      host.showRecoveryKey.mockRejectedValue(new Error('window failed'));

      await component.showRecoveryKey();

      expect(component.recoveryKey()).toBe('closed');
    });

    test('stays on the name with the reason when the name is refused', async () => {
      host.createProfile.mockResolvedValue({ created: false, reason: 'invalid-name' });

      await component.onNameSubmit({ firstName: 'x'.repeat(101), lastName: null });

      expect(component.step()).toBe('name');
      expect(component.error()).toBe('Enter a first name of up to 100 characters.');
      expect(authHttp.refresh).not.toHaveBeenCalled();
    });

    test('lets the learner try again when the profile is unavailable', async () => {
      host.createProfile.mockResolvedValue({ created: false, reason: 'unavailable' });

      await component.onNameSubmit(newcomer);

      expect(component.step()).toBe('name');
      expect(component.error()).toBe("Couldn't create your profile. Try again.");
      expect(component.loading()).toBe(false);
    });

    test('goes to the app when the profile already exists', async () => {
      host.createProfile.mockResolvedValue({ created: false, reason: 'profile-exists' });

      await component.onNameSubmit(newcomer);

      expect(navigate).toHaveBeenCalledWith(['/']);
    });

    test('stays on the name with the reason when the new session fails to open', async () => {
      host.createProfile.mockResolvedValue({ created: true });
      authHttp.refresh.mockRejectedValue(new ApiError(NETWORK_ERROR, OFFLINE_STATUS, undefined));

      await component.onNameSubmit(newcomer);

      expect(component.step()).toBe('name');
      expect(component.error()).toBe(ERROR_MESSAGES[NETWORK_ERROR]);
    });

    describe('finding backups in the suggested cloud folder', () => {
      const foundIn = (folderName: string, count: number) => ({
        found: true as const,
        folderName,
        count,
        newestTakenAt: new Date().toISOString(),
      });

      const launch = (): void => {
        component = TestBed.createComponent(OnboardingComponent).componentInstance;
      };

      const lookedForBackups = async (): Promise<void> => {
        const [{ value: answer }] = host.findSuggestedBackups.mock.results.slice(-1);
        await Promise.resolve(answer).catch(() => undefined);
        await Promise.resolve();
      };

      test('offers the backups the cloud folder holds', async () => {
        const inOneDrive = foundIn('OneDrive', 4);
        host.findSuggestedBackups.mockResolvedValue(inOneDrive);

        launch();
        await lookedForBackups();

        expect(component.offeredBackups()).toEqual(inOneDrive);
      });

      test('offers nothing when the cloud folder holds no backups', async () => {
        await lookedForBackups();

        expect(host.findSuggestedBackups).toHaveBeenCalledOnce();
        expect(component.offeredBackups()).toBeNull();
      });

      test("offers nothing when the shell can't be asked", async () => {
        host.findSuggestedBackups.mockRejectedValue(new Error('bridge closed'));

        launch();
        await lookedForBackups();

        expect(component.offeredBackups()).toBeNull();
      });

      test('stops offering the backups once the profile is created', async () => {
        host.findSuggestedBackups.mockResolvedValue(foundIn('Google Drive', 2));
        host.createProfile.mockResolvedValue({ created: true });
        host.showRecoveryKey.mockResolvedValue('confirmed');
        authHttp.refresh.mockResolvedValue({
          user: learner('Inés'),
          accessToken: crypto.randomUUID(),
        });
        launch();
        await lookedForBackups();
        expect(component.offeredBackups()).not.toBeNull();

        await component.onNameSubmit({ firstName: 'Inés', lastName: null });

        expect(component.offeredBackups()).toBeNull();
      });
    });

    describe('restoring a backup instead', () => {
      test('leaves the page as it is while Cauce starts again on the restored copy', async () => {
        host.restoreFromBackup.mockResolvedValue({ restored: true });

        await component.restoreFromBackup();

        expect(component.step()).toBe('name');
        expect(component.error()).toBeNull();
        expect(navigate).not.toHaveBeenCalled();
      });

      test('stays on the name when the learner goes back', async () => {
        host.restoreFromBackup.mockResolvedValue({ restored: false, reason: 'cancelled' });

        await component.restoreFromBackup();

        expect(component.step()).toBe('name');
        expect(component.error()).toBeNull();
        expect(navigate).not.toHaveBeenCalled();
      });

      test('goes to the app when a profile already exists', async () => {
        host.restoreFromBackup.mockResolvedValue({ restored: false, reason: 'profile-exists' });

        await component.restoreFromBackup();

        expect(navigate).toHaveBeenCalledWith(['/']);
      });

      test('lets the learner try again when restoring is unavailable', async () => {
        host.restoreFromBackup.mockResolvedValue({ restored: false, reason: 'unavailable' });

        await component.restoreFromBackup();

        expect(component.error()).toBe("Couldn't restore a backup right now. Try again.");
      });

      test('shows the reason when asking the shell fails', async () => {
        host.restoreFromBackup.mockRejectedValue(new Error('bridge closed'));

        await component.restoreFromBackup();

        expect(component.error()).toBe(ERROR_MESSAGES.UNEXPECTED_ERROR);
      });

      test('opens the restore screen once while it is already open', async () => {
        let leaveTheScreen: (outcome: unknown) => void = () => undefined;
        host.restoreFromBackup.mockReturnValue(
          new Promise((resolve) => {
            leaveTheScreen = resolve;
          }),
        );

        const firstClick = component.restoreFromBackup();
        void component.restoreFromBackup();

        expect(host.restoreFromBackup).toHaveBeenCalledOnce();
        leaveTheScreen({ restored: false, reason: 'cancelled' });
        await firstClick;
      });

      test('opens the restore screen again once the learner left it', async () => {
        host.restoreFromBackup.mockResolvedValue({ restored: false, reason: 'cancelled' });

        await component.restoreFromBackup();
        await component.restoreFromBackup();

        expect(host.restoreFromBackup).toHaveBeenCalledTimes(2);
      });

      test('clears an earlier error before asking again', async () => {
        host.restoreFromBackup.mockResolvedValueOnce({ restored: false, reason: 'unavailable' });
        host.restoreFromBackup.mockResolvedValueOnce({ restored: false, reason: 'cancelled' });

        await component.restoreFromBackup();
        await component.restoreFromBackup();

        expect(component.error()).toBeNull();
      });
    });
  });
});
