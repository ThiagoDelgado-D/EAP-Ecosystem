import { computed, inject, Injectable, InjectionToken, signal } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { firstValueFrom } from 'rxjs';
import { HostShell } from '@core/host/host-shell';
import { PreferencesRepository } from '@features/settings/domain/preferences.repository';
import { RELEASE_NOTES } from './release-notes';
import { compareVersions, notesInRange, type ReleaseNotes } from './whats-new';
import {
  WhatsNewDialogComponent,
  type WhatsNewDialogData,
} from './whats-new-dialog/whats-new-dialog.component';

export const PUBLISHED_RELEASE_NOTES = new InjectionToken<readonly ReleaseNotes[]>(
  'PUBLISHED_RELEASE_NOTES',
  { providedIn: 'root', factory: () => RELEASE_NOTES },
);

@Injectable({ providedIn: 'root' })
export class WhatsNewStore {
  private readonly host = inject(HostShell);
  private readonly preferences = inject(PreferencesRepository);
  private readonly dialog = inject(MatDialog);
  private readonly notes = inject(PUBLISHED_RELEASE_NOTES);
  private loading: Promise<void> | undefined;
  private checking: Promise<void> | undefined;

  readonly installedVersion = signal<string | null>(null);
  readonly installedNotes = computed(() => {
    const installed = this.installedVersion();
    return installed ? notesInRange(this.notes, { after: null, upTo: installed }) : [];
  });

  load(): Promise<void> {
    this.loading ??= this.host
      .getHostFacts()
      .then((facts) => this.installedVersion.set(facts.appVersion));
    return this.loading;
  }

  showAfterUpdate(): Promise<void> {
    this.checking ??= this.checkOnce().catch(() => undefined);
    return this.checking;
  }

  showInstalled(): Promise<void> {
    const installed = this.installedVersion();
    if (!installed) return Promise.resolve();
    return this.open({
      installedVersion: installed,
      notes: this.installedNotes(),
      afterUpdate: false,
    });
  }

  private async checkOnce(): Promise<void> {
    await this.load();
    const installed = this.installedVersion();
    if (!installed) return;

    const lastSeen = await this.preferences.getLastSeenVersion();
    if (lastSeen !== null && compareVersions(installed, lastSeen) <= 0) return;

    if (lastSeen !== null) {
      const unseen = notesInRange(this.notes, { after: lastSeen, upTo: installed });
      if (unseen.length > 0) {
        await this.open({ installedVersion: installed, notes: unseen, afterUpdate: true });
      }
    }
    await this.preferences.updateLastSeenVersion(installed);
  }

  private async open(data: WhatsNewDialogData): Promise<void> {
    const dialogRef = this.dialog.open<WhatsNewDialogComponent, WhatsNewDialogData>(
      WhatsNewDialogComponent,
      {
        data,
        panelClass: 'app-dialog',
        width: '440px',
        maxWidth: 'calc(100vw - 2rem)',
        maxHeight: 'calc(100vh - 2rem)',
      },
    );
    await firstValueFrom(dialogRef.afterClosed());
  }
}
