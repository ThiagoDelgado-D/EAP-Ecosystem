import { NO_ERRORS_SCHEMA, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { WhatsNewStore } from '@core/whats-new/whats-new.store';
import { AuthStore } from '@features/auth/application/auth.store';
import { PreferencesService } from '@features/settings/application/preferences.service';
import { SettingsLayoutComponent } from './settings-layout.component';

class PageResizes {
  static watching: PageResizes[] = [];
  constructor(private readonly onResize: () => void) {}
  observe(): void {
    PageResizes.watching.push(this);
    this.onResize();
  }
  disconnect(): void {
    PageResizes.watching = PageResizes.watching.filter((watcher) => watcher !== this);
  }
  static grow(): void {
    for (const watcher of PageResizes.watching) watcher.onResize();
  }
}

function render(fragment: string | null) {
  const fragments = new BehaviorSubject<string | null>(fragment);
  TestBed.overrideComponent(SettingsLayoutComponent, {
    set: {
      imports: [],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        {
          provide: PreferencesService,
          useValue: { accountStats: signal(null), loadAccountStats: vi.fn() },
        },
      ],
    },
  });
  TestBed.configureTestingModule({
    imports: [SettingsLayoutComponent],
    providers: [
      { provide: ActivatedRoute, useValue: { fragment: fragments } },
      {
        provide: AuthStore,
        useValue: {
          displayName: signal('Grace Hopper'),
          currentUser: signal(null),
          isEnabled: () => true,
        },
      },
      {
        provide: WhatsNewStore,
        useValue: { installedVersion: signal(null), load: vi.fn().mockResolvedValue(undefined) },
      },
    ],
  });
  const fixture = TestBed.createComponent(SettingsLayoutComponent);
  const scroller = document.createElement('main');
  document.body.append(scroller);
  scroller.append(fixture.nativeElement);
  const scrolledTo: string[] = [];
  Object.defineProperty(Element.prototype, 'scrollIntoView', {
    configurable: true,
    value(this: Element) {
      scrolledTo.push(this.id);
    },
  });
  fixture.detectChanges();
  return { fragments, scroller, scrolledTo };
}

describe('SettingsLayoutComponent', () => {
  beforeEach(() => {
    PageResizes.watching = [];
    vi.stubGlobal('ResizeObserver', PageResizes);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    delete (Element.prototype as Partial<Element>).scrollIntoView;
    document.querySelectorAll('main').forEach((scroller) => scroller.remove());
  });

  test('opens the section the link names', () => {
    const { scrolledTo } = render('feedback');

    expect(scrolledTo).toEqual(['feedback']);
  });

  test('keeps the section in view while the cards above it load', () => {
    const { scrolledTo } = render('feedback');

    PageResizes.grow();

    expect(scrolledTo).toEqual(['feedback', 'feedback']);
  });

  test.each(['wheel', 'touchstart', 'keydown', 'pointerdown'])(
    'lets the learner take over once a %s arrives',
    (input) => {
      const { scroller, scrolledTo } = render('feedback');

      scroller.dispatchEvent(new Event(input));
      PageResizes.grow();

      expect(scrolledTo).toEqual(['feedback']);
    },
  );

  test('opens another section when the link changes on the page', () => {
    const { fragments, scrolledTo } = render(null);

    fragments.next('data');
    PageResizes.grow();

    expect(scrolledTo).toEqual(['data', 'data']);
  });

  test('stays at the top for a section it does not have', () => {
    const { scrolledTo } = render('billing');

    expect(scrolledTo).toEqual([]);
  });

  test('stays at the top for a section hidden on this host', () => {
    const { scrolledTo } = render('updates');

    expect(scrolledTo).toEqual([]);
  });
});
