import { computed, inject, Injectable, signal } from '@angular/core';
import type { UpdateStatus } from 'desktop-channel';
import { HostShell } from '../host-shell';

@Injectable({ providedIn: 'root' })
export class UpdateNoticeStore {
  private readonly host = inject(HostShell);
  private loading: Promise<void> | undefined;

  private readonly status = signal<UpdateStatus>({ state: 'unsupported' });
  readonly relaunching = signal(false);
  readonly readyVersion = computed(() => {
    const status = this.status();
    return status.state === 'ready' ? status.version : null;
  });

  load(): Promise<void> {
    this.loading ??= this.follow().catch(() => undefined);
    return this.loading;
  }

  async relaunch(): Promise<void> {
    if (this.relaunching()) return;
    this.relaunching.set(true);
    const outcome = await this.host.restartToUpdate().catch(() => 'nothing-to-install' as const);
    if (outcome !== 'restarting') this.relaunching.set(false);
  }

  private async follow(): Promise<void> {
    const facts = await this.host.getHostFacts();
    if (!facts.inPlaceUpdates) return;
    this.host.onUpdateStatus((status) => this.status.set(status));
    this.status.set(await this.host.getUpdateStatus());
  }
}
