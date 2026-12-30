import { Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import type {
  BackupRestoreOutcome,
  ProfileCreation,
  RecoveryKeyOutcome,
  SuggestedBackups,
} from 'desktop-channel';
import { HostShell } from '@core/host/host-shell';
import { AuthStore } from '@features/auth/application/auth.store';
import { AuthHttpService } from '@features/auth/infrastructure/auth-http.service';
import {
  OnboardingHttpService,
  type CompleteOnboardingRequest,
} from '@features/auth/infrastructure/onboarding-http.service';
import { IntakeHttpService } from '@features/auth/infrastructure/intake-http.service';
import { OPTIONAL_MODULES } from '@features/auth/domain/auth.model';
import type {
  ComposedSetup,
  ConfirmedSetup,
  IntakeGoal,
  StudyStyle,
} from '@features/auth/domain/intake.model';
import { messageOf } from '@core/errors/error-messages';
import {
  NameStepComponent,
  type FoundBackups,
  type LearnerName,
} from './name-step/name-step.component';
import {
  RecoveryKeyStepComponent,
  type RecoveryKeyStepState,
} from './recovery-key-step/recovery-key-step.component';
import { IntakeStepComponent } from './intake-step/intake-step.component';
import { SetupStepComponent } from './setup-step/setup-step.component';
import { OnboardingProgressComponent } from './onboarding-progress/onboarding-progress.component';
import { OnboardingBrandComponent } from './onboarding-brand/onboarding-brand.component';
import { GOAL_OPTIONS, STUDY_STYLE_OPTIONS } from './intake-options';

const STEPS = ['name', 'goals', 'style', 'setup'] as const;

type OnboardingStep = (typeof STEPS)[number];

type CreationRefusal = Extract<ProfileCreation, { created: false }>['reason'];

const PROFILE_REFUSAL_MESSAGES: Record<Exclude<CreationRefusal, 'profile-exists'>, string> = {
  'invalid-name': 'Enter a first name of up to 100 characters.',
  unavailable: "Couldn't create your profile. Try again.",
};

type RestoreRefusal = Extract<BackupRestoreOutcome, { restored: false }>['reason'];

const RESTORE_REFUSAL_MESSAGES: Record<
  Exclude<RestoreRefusal, 'profile-exists' | 'cancelled'>,
  string
> = {
  unavailable: "Couldn't restore a backup right now. Try again.",
};

@Component({
  selector: 'app-onboarding',
  standalone: true,
  imports: [
    NameStepComponent,
    RecoveryKeyStepComponent,
    IntakeStepComponent,
    SetupStepComponent,
    OnboardingProgressComponent,
    OnboardingBrandComponent,
  ],
  templateUrl: './onboarding.component.html',
})
export class OnboardingComponent {
  private readonly onboardingService = inject(OnboardingHttpService);
  private readonly intakeService = inject(IntakeHttpService);
  private readonly authStore = inject(AuthStore);
  private readonly authHttp = inject(AuthHttpService);
  private readonly host = inject(HostShell);
  private readonly router = inject(Router);

  readonly STEPS = STEPS;
  readonly GOAL_OPTIONS = GOAL_OPTIONS;
  readonly STUDY_STYLE_OPTIONS = STUDY_STYLE_OPTIONS;
  readonly step = signal<OnboardingStep>('name');
  readonly stepNumber = computed(() => STEPS.indexOf(this.step()) + 1);
  readonly firstLaunch = signal(!this.authStore.isAuthenticated());
  readonly firstName = signal(this.authStore.currentUser()?.firstName ?? '');
  readonly email = this.authStore.currentUser()?.email ?? '';
  readonly goals = signal<IntakeGoal[]>([]);
  readonly studyStyle = signal<StudyStyle | null>(null);
  readonly answeredStyle = computed(() => {
    const studyStyle = this.studyStyle();
    return studyStyle ? [studyStyle] : [];
  });
  readonly setup = signal<ComposedSetup | null>(null);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly recoveryKey = signal<RecoveryKeyStepState | null>(null);
  private readonly foundBackups = signal<FoundBackups | null>(null);
  readonly offeredBackups = computed(() => (this.firstLaunch() ? this.foundBackups() : null));
  private restoring = false;

  constructor() {
    if (this.firstLaunch()) void this.lookForSuggestedBackups();
  }

  private async lookForSuggestedBackups(): Promise<void> {
    let suggested: SuggestedBackups;
    try {
      suggested = await this.host.findSuggestedBackups();
    } catch {
      return;
    }
    if (suggested.found) this.foundBackups.set(suggested);
  }

  goTo(step: OnboardingStep): void {
    this.error.set(null);
    this.step.set(step);
  }

  async onNameSubmit({ firstName, lastName }: LearnerName): Promise<void> {
    this.firstName.set(firstName);
    if (this.firstLaunch()) {
      await this.createProfile({ firstName, lastName });
      return;
    }
    this.goTo('goals');
  }

  private async createProfile(profile: LearnerName): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      const creation = await this.host.createProfile(profile);
      if (!creation.created) {
        await this.refuseProfile(creation.reason);
        return;
      }
      const session = await this.authHttp.refresh();
      this.authStore.setSession(session.user, session.accessToken);
      this.firstLaunch.set(false);
      this.loading.set(false);
      await this.showRecoveryKey();
    } catch (error) {
      this.error.set(messageOf(error));
    } finally {
      this.loading.set(false);
    }
  }

  async restoreFromBackup(): Promise<void> {
    if (this.restoring) return;
    this.restoring = true;
    this.error.set(null);
    try {
      const outcome = await this.host.restoreFromBackup();
      if (!outcome.restored) await this.refuseRestore(outcome.reason);
    } catch (error) {
      this.error.set(messageOf(error));
    } finally {
      this.restoring = false;
    }
  }

  private async refuseRestore(reason: RestoreRefusal): Promise<void> {
    if (reason === 'profile-exists') {
      await this.router.navigate(['/']);
      return;
    }
    if (reason === 'cancelled') return;
    this.error.set(RESTORE_REFUSAL_MESSAGES[reason]);
  }

  async showRecoveryKey(): Promise<void> {
    this.recoveryKey.set('waiting');
    let outcome: RecoveryKeyOutcome;
    try {
      outcome = await this.host.showRecoveryKey();
    } catch {
      outcome = 'closed';
    }
    if (outcome === 'closed') {
      this.recoveryKey.set('closed');
      return;
    }
    this.recoveryKey.set(null);
    this.goTo('goals');
  }

  private async refuseProfile(reason: CreationRefusal): Promise<void> {
    if (reason === 'profile-exists') {
      await this.router.navigate(['/']);
      return;
    }
    this.error.set(PROFILE_REFUSAL_MESSAGES[reason]);
  }

  onGoalsSubmit(goals: IntakeGoal[]): void {
    this.goals.set(goals);
    this.goTo('style');
  }

  async onStyleSubmit([studyStyle]: StudyStyle[]): Promise<void> {
    this.studyStyle.set(studyStyle);
    this.loading.set(true);
    this.error.set(null);
    try {
      this.setup.set(await this.intakeService.previewSetup({ goals: this.goals(), studyStyle }));
      this.goTo('setup');
    } catch (error) {
      this.error.set(messageOf(error));
    } finally {
      this.loading.set(false);
    }
  }

  async onSetupConfirm(confirmed: ConfirmedSetup): Promise<void> {
    const studyStyle = this.studyStyle();
    if (!studyStyle) return;
    await this.complete({
      firstName: this.firstName(),
      enabledModules: confirmed.enabledModules,
      intake: { goals: this.goals(), studyStyle },
      weeklyGoalMinutes: confirmed.weeklyGoalMinutes,
    });
  }

  async onSkip(): Promise<void> {
    await this.complete({ firstName: this.firstName(), enabledModules: [...OPTIONAL_MODULES] });
  }

  private async complete(request: CompleteOnboardingRequest): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      const user = await this.onboardingService.completeOnboarding(request);
      this.authStore.setSession(user, this.authStore.accessToken()!);
      await this.router.navigate(['/dashboard']);
    } catch (error) {
      this.error.set(messageOf(error));
    } finally {
      this.loading.set(false);
    }
  }
}
