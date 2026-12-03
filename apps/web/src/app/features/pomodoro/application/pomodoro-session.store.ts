import { EnvironmentInjector, Injectable, computed, effect, inject, signal } from '@angular/core';
import { ErrorNotifier } from '@core/errors/error-notifier.service';
import { messageOf } from '@core/errors/error-messages';
import { ToastService } from '@core/toast/toast.service';
import { PomodoroRepository } from '@features/pomodoro/domain/pomodoro.repository';
import type {
  Break,
  ContinueSessionResult,
  Segment,
  SegmentTarget,
  Session,
  StartSessionPayload,
  SuggestedCandidate,
  SuggestionCalibration,
  SwitchTargetResult,
} from '@features/pomodoro/domain/pomodoro.model';
import {
  playBoundaryChime,
  readSoundId,
  readSoundPreference,
  readVolume,
  writeSoundId,
  writeSoundPreference,
  writeVolume,
  type SoundId,
} from './pomodoro-sound';

export type PomodoroPhase = 'focus' | 'break';

function formatClock(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60)
    .toString()
    .padStart(2, '0');
  const seconds = (totalSeconds % 60).toString().padStart(2, '0');
  return `${minutes}:${seconds}`;
}

function syntheticInitialSegment(sessionId: string, target: SegmentTarget): Segment {
  const base = { id: 'initial', sessionId, startSec: 0 };
  if (target.kind === 'node') {
    return {
      ...base,
      targetKind: 'node',
      learningPathId: target.learningPathId,
      learningPathNodeId: target.learningPathNodeId,
      resourceId: target.resourceId,
    };
  }
  if (target.kind === 'resource') {
    return { ...base, targetKind: 'resource', resourceId: target.resourceId };
  }
  return { ...base, targetKind: 'free' };
}

@Injectable()
export class PomodoroSessionStore {
  private readonly repository = inject(PomodoroRepository);
  private readonly errorNotifier = inject(ErrorNotifier);
  private readonly toast = inject(ToastService);
  private readonly injector = inject(EnvironmentInjector);
  private miniWidgetOrchestratorLoaded = false;

  // Tests can await this so the lazy orchestrator import settles before the file's env tears down.
  miniWidgetOrchestratorReady: Promise<void> = Promise.resolve();

  readonly activeSession = signal<Session | null>(null);
  readonly segments = signal<Segment[]>([]);
  readonly justAutoClosed = signal<{ session: Session; segments: Segment[] } | null>(null);
  readonly plannedTimeReached = signal(false);
  readonly soundEnabled = signal(readSoundPreference());
  readonly soundId = signal<SoundId>(readSoundId());
  readonly volume = signal(readVolume());
  private plannedTimeReachedHandledForSessionId: string | null = null;
  readonly suggestions = signal<SuggestedCandidate[]>([]);
  readonly suggestionsLoading = signal(false);
  readonly suggestionsError = signal(false);
  readonly starting = signal(false);
  readonly switchingTarget = signal(false);
  readonly rehydrating = signal(false);
  readonly error = signal<string | null>(null);

  readonly paused = signal(false);
  readonly phase = signal<PomodoroPhase>('focus');
  private readonly now = signal(new Date());
  private intervalId: ReturnType<typeof setInterval> | null = null;

  readonly activeBreak = signal<Break | null>(null);
  private readonly breakNow = signal(new Date());

  readonly elapsedSec = computed(() => {
    const session = this.activeSession();
    if (!session) return 0;
    return Math.max(0, Math.floor((this.now().getTime() - session.startedAt.getTime()) / 1000));
  });

  readonly totalSec = computed(() => (this.activeSession()?.plannedMin ?? 0) * 60);

  readonly remainingSec = computed(() => Math.max(0, this.totalSec() - this.elapsedSec()));

  readonly remainingLabel = computed(() => formatClock(this.remainingSec()));

  readonly progressFraction = computed(() => {
    const total = this.totalSec();
    return total > 0 ? Math.min(1, this.elapsedSec() / total) : 0;
  });

  readonly breakElapsedSec = computed(() => {
    const activeBreak = this.activeBreak();
    if (!activeBreak?.startedAt) return 0;
    const rawElapsed = Math.max(
      0,
      Math.floor((this.breakNow().getTime() - activeBreak.startedAt.getTime()) / 1000),
    );
    return Math.min(rawElapsed, activeBreak.durationSec);
  });

  readonly breakRemainingSec = computed(() =>
    Math.max(0, (this.activeBreak()?.durationSec ?? 0) - this.breakElapsedSec()),
  );

  readonly breakRemainingLabel = computed(() => formatClock(this.breakRemainingSec()));

  readonly breakProgressFraction = computed(() => {
    const total = this.activeBreak()?.durationSec ?? 0;
    return total > 0 ? Math.min(1, this.breakElapsedSec() / total) : 0;
  });

  private readonly hasReachedPlannedTime = computed(
    () => this.phase() === 'focus' && !this.paused() && this.remainingSec() === 0,
  );

  private readonly hasReachedBreakEnd = computed(
    () => this.phase() === 'break' && this.breakRemainingSec() === 0,
  );

  private breakEndHandledForBreakId: string | null = null;

  constructor() {
    effect(() => {
      const session = this.activeSession();
      if (!session || !this.hasReachedPlannedTime()) return;
      if (this.plannedTimeReachedHandledForSessionId === session.id) return;

      this.plannedTimeReachedHandledForSessionId = session.id;
      this.plannedTimeReached.set(true);
      if (this.soundEnabled()) playBoundaryChime(this.soundId(), this.volume());
    });

    effect(() => {
      const activeBreak = this.activeBreak();
      if (!activeBreak || !this.hasReachedBreakEnd()) return;
      if (this.breakEndHandledForBreakId === activeBreak.id) return;

      this.breakEndHandledForBreakId = activeBreak.id;
      void this.endBreakOnTime();
    });
  }

  private async endBreakOnTime(): Promise<void> {
    const ended = await this.endBreak();
    if (!ended) return;
    if (this.soundEnabled()) playBoundaryChime(this.soundId(), this.volume());
    this.toast.show('Break over', 'info');
  }

  togglePause(): void {
    this.paused.update((v) => !v);
  }

  toggleSound(): void {
    this.soundEnabled.update((v) => !v);
    writeSoundPreference(this.soundEnabled());
  }

  setSoundId(id: SoundId): void {
    this.soundId.set(id);
    writeSoundId(id);
  }

  setVolume(volume: number): void {
    const clamped = Math.min(1, Math.max(0, volume));
    this.volume.set(clamped);
    writeVolume(clamped);
  }

  clearAutoClosed(): void {
    this.justAutoClosed.set(null);
  }

  async continueAtPlannedTime(): Promise<boolean> {
    const session = this.activeSession();
    if (!session) return true;
    let result: ContinueSessionResult;
    try {
      result = await this.repository.continueSession(session.id);
    } catch (error) {
      this.errorNotifier.notify(error);
      return false;
    }
    this.activeSession.set(result.session);
    this.segments.set(result.segments);
    this.plannedTimeReached.set(false);
    return true;
  }

  async extendFocusSession(minutes = 5): Promise<boolean> {
    const session = this.activeSession();
    if (!session) return true;
    let extended: Session;
    try {
      extended = await this.repository.extendSession(session.id, minutes);
    } catch (error) {
      this.errorNotifier.notify(error);
      return false;
    }
    this.activeSession.set(extended);
    this.plannedTimeReached.set(false);
    this.plannedTimeReachedHandledForSessionId = null;
    return true;
  }

  async startBreak(): Promise<boolean> {
    let activeBreak: Break;
    try {
      activeBreak = await this.repository.startBreak();
    } catch (error) {
      this.errorNotifier.notify(error);
      return false;
    }
    this.clearActiveSession();
    this.activeBreak.set(activeBreak);
    this.breakNow.set(new Date());
    this.phase.set('break');
    this.startTicking();
    return true;
  }

  async extendBreak(seconds = 300): Promise<boolean> {
    const activeBreak = this.activeBreak();
    if (!activeBreak) return true;
    let extended: Break;
    try {
      extended = await this.repository.extendBreak(activeBreak.id, seconds);
    } catch (error) {
      this.errorNotifier.notify(error);
      return false;
    }
    this.activeBreak.set(extended);
    return true;
  }

  async endBreak(): Promise<boolean> {
    const activeBreak = this.activeBreak();
    if (!activeBreak) return true;
    try {
      await this.repository.endBreak(activeBreak.id);
    } catch (error) {
      this.errorNotifier.notify(error);
      return false;
    }
    this.stopTicking();
    this.phase.set('focus');
    this.activeBreak.set(null);
    this.paused.set(false);
    return true;
  }

  private startTicking(): void {
    this.stopTicking();
    this.paused.set(false);
    this.now.set(new Date());
    this.intervalId = setInterval(() => {
      if (this.paused()) return;
      if (this.phase() === 'break') this.breakNow.set(new Date());
      else this.now.set(new Date());
    }, 1000);
    this.ensureMiniWidgetOrchestrator();
  }

  private stopTicking(): void {
    if (this.intervalId !== null) clearInterval(this.intervalId);
    this.intervalId = null;
  }

  private ensureMiniWidgetOrchestrator(): void {
    if (this.miniWidgetOrchestratorLoaded) return;
    this.miniWidgetOrchestratorLoaded = true;
    this.miniWidgetOrchestratorReady = import('./pomodoro-mini-widget-orchestrator.service')
      .then(({ PomodoroMiniWidgetOrchestratorService }) => {
        this.injector.get(PomodoroMiniWidgetOrchestratorService);
      })
      .catch(() => {});
  }

  private pendingRehydrate: Promise<Session | null> | null = null;

  rehydrate(): Promise<Session | null> {
    if (this.pendingRehydrate) return this.pendingRehydrate;
    this.pendingRehydrate = this.restoreActiveState().finally(() => {
      this.pendingRehydrate = null;
    });
    return this.pendingRehydrate;
  }

  private async restoreActiveState(): Promise<Session | null> {
    this.rehydrating.set(true);
    try {
      const snapshot = await this.repository.getActiveSession();
      if (snapshot && 'autoClosed' in snapshot) {
        this.justAutoClosed.set({ session: snapshot.session, segments: snapshot.segments });
        return null;
      }
      if (snapshot) {
        this.activeSession.set(snapshot.session);
        this.segments.set(snapshot.segments);
        this.phase.set('focus');
        this.startTicking();
        return snapshot.session;
      }

      const activeBreak = await this.repository.getActiveBreak();
      if (activeBreak) {
        this.activeBreak.set(activeBreak);
        this.breakNow.set(new Date());
        this.phase.set('break');
        this.startTicking();
      }
      return null;
    } catch {
      return null;
    } finally {
      this.rehydrating.set(false);
    }
  }

  async loadSuggestions(calibration?: SuggestionCalibration): Promise<void> {
    this.suggestionsLoading.set(true);
    this.suggestionsError.set(false);
    try {
      this.suggestions.set(await this.repository.getSuggestion(calibration));
    } catch {
      this.suggestions.set([]);
      this.suggestionsError.set(true);
    } finally {
      this.suggestionsLoading.set(false);
    }
  }

  async start(payload: StartSessionPayload): Promise<Session | undefined> {
    this.starting.set(true);
    this.error.set(null);
    try {
      const session = await this.repository.startSession(payload);
      this.clearPlannedTimePrompt();
      this.activeSession.set(session);
      this.segments.set([syntheticInitialSegment(session.id, payload.target)]);
      this.phase.set('focus');
      this.startTicking();
      return session;
    } catch (error) {
      this.error.set(messageOf(error));
      return undefined;
    } finally {
      this.starting.set(false);
    }
  }

  async switchTarget(target: SegmentTarget): Promise<boolean> {
    const session = this.activeSession();
    if (!session) return true;
    this.switchingTarget.set(true);
    let switched: SwitchTargetResult;
    try {
      switched = await this.repository.switchTarget(session.id, target);
    } catch (error) {
      this.errorNotifier.notify(error);
      return false;
    } finally {
      this.switchingTarget.set(false);
    }
    this.segments.update((segs) => [...segs.slice(0, -1), switched.closedSegment, switched.openedSegment]);
    return true;
  }

  async attachOpenSegment(target: SegmentTarget): Promise<boolean> {
    const session = this.activeSession();
    if (!session) return true;
    let segment: Segment;
    try {
      segment = await this.repository.attachOpenSegment(session.id, target);
    } catch (error) {
      this.errorNotifier.notify(error);
      return false;
    }
    this.segments.update((segs) => [...segs.slice(0, -1), segment]);
    return true;
  }

  async end(): Promise<boolean> {
    if (!this.activeSession()) return true;
    try {
      await this.closeActiveSession();
    } catch (error) {
      this.errorNotifier.notify(error);
      return false;
    }
    return true;
  }

  private async closeActiveSession(): Promise<void> {
    const session = this.activeSession();
    if (!session) return;
    await this.repository.endSession(session.id);
    this.clearActiveSession();
  }

  private clearActiveSession(): void {
    this.stopTicking();
    this.clearPlannedTimePrompt();
    this.activeSession.set(null);
    this.segments.set([]);
    this.phase.set('focus');
    this.activeBreak.set(null);
  }

  private clearPlannedTimePrompt(): void {
    this.plannedTimeReached.set(false);
    this.plannedTimeReachedHandledForSessionId = null;
  }
}
