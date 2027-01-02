import { Component, computed, inject, input, output } from '@angular/core';
import { RouterLink, type Params } from '@angular/router';
import { ScrambleComponent } from '@shared/components/scramble/scramble.component';
import { RevealDirective } from '@shared/components/reveal/reveal.directive';
import { LearningResource } from '@features/learning-resource/domain/learning-resource.model.js';
import type { ScoredRecommendation } from '@features/recommendation/domain/recommendation.model';
import { recommendedEntryQueryParams } from '@features/pomodoro/presentation/start/recommended-entry';
import { AuthStore } from '@features/auth/application/auth.store';
import { CAPABILITY_KEY } from '@features/auth/domain/auth.model';

interface EntryLink {
  commands: string[];
  queryParams: Params;
}

const UNTITLED_HUE = 100;

function hashHue(title: string): number {
  let h = 0;
  for (let i = 0; i < title.length; i += 1) h = (h * 31 + (title.codePointAt(i) ?? 0)) % 360;
  return h;
}

@Component({
  selector: 'app-ideal-match',
  standalone: true,
  imports: [RouterLink, ScrambleComponent, RevealDirective],
  templateUrl: './ideal-match.component.html',
})
export class IdealMatchComponent {
  readonly recommendation = input.required<ScoredRecommendation | null>();
  readonly resource = input<LearningResource | null>(null);
  readonly secondary = input<ScoredRecommendation[]>([]);
  readonly catalogMinutes = input(0);
  readonly dismissedCount = input(0);
  readonly error = input<string | null>(null);

  readonly dismissed = output<ScoredRecommendation>();
  readonly restored = output<void>();

  private readonly authStore = inject(AuthStore);
  readonly showPomodoro = computed(() => this.authStore.isEnabled(CAPABILITY_KEY.POMODORO));
  private readonly showPaths = computed(() => this.authStore.isEnabled(CAPABILITY_KEY.LEARNING_PATHS));

  readonly displayResource = computed(() => {
    const rec = this.recommendation();
    const r = this.resource();
    const matched = r && rec && rec.resourceId === r.id ? r : null;
    const energyRaw = matched?.energyLevel ?? 'Medium';
    return {
      title: rec?.title ?? 'Quiet catalog',
      desc: matched?.notes ?? null,
      duration: matched?.estimatedDuration.value ?? null,
      resource: matched,
      score: rec?.score ?? null,
      why: rec?.why ?? [],
      kindLabel: 'Resource',
      energyLabel: energyRaw.toLowerCase(),
      difficulty: matched?.difficulty ?? '—',
    };
  });

  entryLink(rec: ScoredRecommendation): EntryLink {
    if (this.showPomodoro()) return { commands: ['/pomodoro'], queryParams: recommendedEntryQueryParams(rec) };
    if (this.opensPathStep(rec)) return { commands: ['/paths', rec.pathId!], queryParams: { node: rec.nodeId } };
    if (rec.resourceId) return { commands: ['/resources', rec.resourceId], queryParams: {} };
    return { commands: ['/resources'], queryParams: {} };
  }

  entryLabel(rec: ScoredRecommendation): string {
    if (this.showPomodoro()) return 'Focus now';
    return this.opensPathStep(rec) ? 'Open step' : 'Open resource';
  }

  entryAriaLabel(rec: ScoredRecommendation): string {
    return this.showPomodoro() ? `Focus on ${rec.title}` : `Open ${rec.title}`;
  }

  private opensPathStep(rec: ScoredRecommendation): boolean {
    return this.showPaths() && !!rec.pathId && !!rec.nodeId;
  }

  dismissTop(): void {
    const top = this.recommendation();
    if (!top) return;
    this.dismissed.emit(top);
  }

  readonly ringR = 30;
  readonly ringC = 2 * Math.PI * 30;

  ringTone(): string {
    const score = this.displayResource().score ?? 0;
    if (score > 70) return 'var(--color-accent)';
    if (score > 45) return 'var(--tone-ochre, var(--color-accent))';
    return 'var(--tone-ember, var(--color-accent))';
  }

  ringOffset(): number {
    const score = this.displayResource().score ?? 0;
    const pct = Math.max(0, Math.min(1, score / 100));
    return this.ringC * (1 - pct);
  }

  maxSecondaryScore(): number {
    return Math.max(1, ...this.secondary().map((s) => s.score));
  }

  secondaryWidthPct(score: number): number {
    return Math.max(6, (score / this.maxSecondaryScore()) * 100);
  }

  coverStyle(title: string, score?: number): string {
    const hue = title ? hashHue(title) : UNTITLED_HUE;
    const tone =
      score === undefined
        ? 'var(--color-accent)'
        : score > 70
          ? 'var(--color-accent)'
          : score > 45
            ? 'var(--tone-ochre, var(--color-accent))'
            : 'var(--tone-ember, var(--color-accent))';
    return `--cover-h: ${hue}deg; --cover-a: ${tone};`;
  }
}
