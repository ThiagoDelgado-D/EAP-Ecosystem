import { TestBed } from '@angular/core/testing';
import { WhatsNewStore } from '../whats-new.store';
import { WhatsNewPromptComponent } from './whats-new-prompt.component';

describe('WhatsNewPromptComponent', () => {
  test('asks whether to show what changed once it appears', async () => {
    const whatsNew = { showAfterUpdate: vi.fn().mockResolvedValue(undefined) };
    TestBed.configureTestingModule({
      imports: [WhatsNewPromptComponent],
      providers: [{ provide: WhatsNewStore, useValue: whatsNew }],
    });

    await TestBed.createComponent(WhatsNewPromptComponent).componentInstance.ngOnInit();

    expect(whatsNew.showAfterUpdate).toHaveBeenCalledOnce();
  });
});
