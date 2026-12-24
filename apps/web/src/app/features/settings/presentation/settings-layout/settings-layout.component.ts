import { Component, AfterViewInit, DestroyRef, ElementRef, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { AccountComponent } from '@features/settings/presentation/account/account.component';
import { PreferencesComponent } from '@features/settings/presentation/preferences/preferences.component';
import { ModulesComponent } from '@features/settings/presentation/modules/modules.component';
import { WidgetsComponent } from '@features/settings/presentation/widgets/widgets.component';
import { PomodoroSettingsComponent } from '@features/pomodoro/presentation/settings/pomodoro-settings.component';
import { SessionsComponent } from '@features/settings/presentation/sessions/sessions.component';
import { SecurityComponent } from '@features/settings/presentation/security/security.component';
import { NotificationsComponent } from '@features/settings/presentation/notifications/notifications.component';
import { ImportExportComponent } from '@features/settings/presentation/import-export/import-export.component';
import { DangerZoneComponent } from '@features/settings/presentation/danger-zone/danger-zone.component';
import { UpdatesCardComponent } from '@features/settings/presentation/updates/updates-card/updates-card.component';
import { FeedbackCardComponent } from '@features/settings/presentation/feedback/feedback-card/feedback-card.component';
import { WhatsNewStore } from '@core/whats-new/whats-new.store';
import { RevealDirective } from '@shared/components/reveal/reveal.directive';
import { AuthStore } from '@features/auth/application/auth.store';
import { CAPABILITY_KEY } from '@features/auth/domain/auth.model';
import { PreferencesService } from '@features/settings/application/preferences.service';
import { SessionService } from '@features/settings/application/session.service';
import { PreferencesRepository } from '@features/settings/domain/preferences.repository';
import { SessionRepository } from '@features/settings/domain/session.repository';
import { PreferencesHttpRepository } from '@features/settings/infrastructure/preferences-http.repository';
import { SessionHttpRepository } from '@features/settings/infrastructure/session-http.repository';

interface SettingsSection {
  id: string;
  label: string;
  title: string;
  detail: string;
}

const LEARNER_INPUTS = ['wheel', 'touchstart', 'keydown', 'pointerdown'] as const;

type SettingsSectionTuple = [id: string, label: string, title: string, detail: string];

const SETTINGS_SECTIONS_DATA: SettingsSectionTuple[] = [
  ['account', 'Account', 'Account', 'Who is signed in.'],
  ['appearance', 'Appearance', 'Appearance', 'Saved to your profile and restored each sign-in.'],
  ['modules', 'Modules', 'Active modules', 'What you disable leaves navigation and stops being queried.'],
  ['widgets', 'Widgets', 'Dashboard widgets', 'Choose which blocks appear on Home.'],
  ['pomodoro', 'Pomodoro', 'Pomodoro', 'Sound, default view and hints for focus sessions.'],
  ['sessions', 'Sessions', 'Active sessions', 'Devices with a live token. Revoke any without closing this one.'],
  ['security', 'Security', 'Login & security', 'Manage sign-in methods and security settings.'],
  ['notifications', 'Notifications', 'Notifications', 'Control what you get notified about.'],
  ['updates', 'Updates', 'Updates', 'The version on this computer and what changed in it.'],
  ['data', 'Data', 'Import & export', 'Back up your data or migrate from another tool.'],
  ['feedback', 'Feedback', 'Send feedback', 'Tell us about a bug, an idea or something confusing.'],
  ['danger', 'Danger zone', 'Danger zone', 'Irreversible actions for your account.'],
];

@Component({
  selector: 'app-settings-layout',
  standalone: true,
  imports: [
    AccountComponent,
    PreferencesComponent,
    ModulesComponent,
    WidgetsComponent,
    PomodoroSettingsComponent,
    SessionsComponent,
    SecurityComponent,
    NotificationsComponent,
    ImportExportComponent,
    DangerZoneComponent,
    UpdatesCardComponent,
    FeedbackCardComponent,
    RevealDirective,
  ],
  providers: [
    PreferencesService,
    SessionService,
    { provide: PreferencesRepository, useClass: PreferencesHttpRepository },
    { provide: SessionRepository, useClass: SessionHttpRepository },
  ],
  templateUrl: './settings-layout.component.html',
})
export class SettingsLayoutComponent implements OnInit, AfterViewInit, OnDestroy {
  private readonly authStore = inject(AuthStore);
  private readonly preferencesService = inject(PreferencesService);
  private readonly whatsNew = inject(WhatsNewStore);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  readonly displayName = this.authStore.displayName;
  readonly accountEmail = () => this.authStore.currentUser()?.email ?? null;
  readonly accountStats = this.preferencesService.accountStats;
  readonly showPomodoro = computed(() => this.authStore.isEnabled(CAPABILITY_KEY.POMODORO));
  readonly showUpdates = computed(() => this.whatsNew.installedVersion() !== null);
  readonly sections = computed<SettingsSection[]>(() =>
    SETTINGS_SECTIONS_DATA.filter(([id]) => id !== 'pomodoro' || this.showPomodoro())
      .filter(([id]) => id !== 'updates' || this.showUpdates())
      .map(([id, label, title, detail]) => ({ id, label, title, detail })),
  );

  readonly activeSection = signal('account');

  private readonly host = inject(ElementRef<HTMLElement>);
  private scroller: HTMLElement | null = null;
  private onScroll = (): void => this.updateActiveFromScroll();
  private keepingInView: ResizeObserver | null = null;
  private stopKeepingInView = (): void => {
    this.keepingInView?.disconnect();
    this.keepingInView = null;
  };

  ngOnInit(): void {
    void this.preferencesService.loadAccountStats();
    void this.whatsNew.load();
  }

  ngAfterViewInit(): void {
    this.route.fragment
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((fragment) => this.openSection(fragment));
    this.scroller = this.host.nativeElement.closest('main');
    if (!this.scroller) return;
    this.scroller.addEventListener('scroll', this.onScroll, { passive: true });
    for (const input of LEARNER_INPUTS) {
      this.scroller.addEventListener(input, this.stopKeepingInView, { passive: true });
    }
    this.updateActiveFromScroll();
  }

  ngOnDestroy(): void {
    this.stopKeepingInView();
    this.scroller?.removeEventListener('scroll', this.onScroll);
    for (const input of LEARNER_INPUTS) {
      this.scroller?.removeEventListener(input, this.stopKeepingInView);
    }
    this.scroller = null;
  }

  private updateActiveFromScroll(): void {
    const scroller = this.scroller;
    if (!scroller) return;
    const sections = this.sections();
    const last = sections[sections.length - 1]!.id;
    const atBottom = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 24;
    if (atBottom) {
      this.activeSection.set(last);
      return;
    }
    const line = scroller.getBoundingClientRect().top + scroller.clientHeight * 0.4;
    let current = sections[0]!.id;
    for (const section of sections) {
      const el = document.getElementById(section.id);
      if (el && el.getBoundingClientRect().top <= line) current = section.id;
    }
    this.activeSection.set(current);
  }

  private openSection(id: string | null): void {
    if (!id) return;
    if (!this.sections().some((section) => section.id === id)) return;
    this.stopKeepingInView();
    this.activeSection.set(id);
    this.keepingInView = new ResizeObserver(() =>
      document.getElementById(id)?.scrollIntoView({ block: 'start' }),
    );
    this.keepingInView.observe(this.host.nativeElement);
  }

  scrollTo(id: string): void {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    this.activeSection.set(id);
  }
}
