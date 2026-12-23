import { Component, inject, OnInit } from '@angular/core';
import { WhatsNewStore } from '../whats-new.store';

@Component({
  selector: 'app-whats-new-prompt',
  standalone: true,
  template: '',
})
export class WhatsNewPromptComponent implements OnInit {
  private readonly whatsNew = inject(WhatsNewStore);

  ngOnInit(): Promise<void> {
    return this.whatsNew.showAfterUpdate();
  }
}
