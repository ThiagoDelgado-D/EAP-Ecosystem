import { Component, computed, inject } from '@angular/core';
import { WhatsNewStore } from '@core/whats-new/whats-new.store';

@Component({
  selector: 'app-updates-card',
  standalone: true,
  templateUrl: './updates-card.component.html',
})
export class UpdatesCardComponent {
  private readonly whatsNew = inject(WhatsNewStore);

  readonly installedVersion = this.whatsNew.installedVersion;
  readonly hasNotes = computed(() => this.whatsNew.installedNotes().length > 0);

  showWhatsNew(): Promise<void> {
    return this.whatsNew.showInstalled();
  }
}
