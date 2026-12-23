import { CdkTrapFocus } from '@angular/cdk/a11y';
import {
  CdkConnectedOverlay,
  CdkOverlayOrigin,
  type ConnectedPosition,
} from '@angular/cdk/overlay';
import { Component, computed, effect, inject, OnInit, signal } from '@angular/core';
import { DataProtectionStore } from '../data-protection.store';
import { ProtectDataChecklistComponent } from '../protect-data-checklist/protect-data-checklist.component';

const RING_RADIUS = 8.5;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;

@Component({
  selector: 'app-protect-data-ring',
  standalone: true,
  imports: [CdkOverlayOrigin, CdkConnectedOverlay, CdkTrapFocus, ProtectDataChecklistComponent],
  templateUrl: './protect-data-ring.component.html',
})
export class ProtectDataRingComponent implements OnInit {
  private readonly protection = inject(DataProtectionStore);

  readonly ringRadius = RING_RADIUS;
  readonly ringLength = RING_LENGTH;
  readonly checklist = this.protection.checklist;
  readonly open = signal(false);
  readonly ringOffset = computed(() => {
    const checklist = this.checklist();
    return checklist ? RING_LENGTH * (1 - checklist.done / checklist.total) : RING_LENGTH;
  });
  readonly stepsLeftLabel = computed(() => {
    const left = this.checklist()?.left ?? 0;
    return left === 1 ? '1 step left' : `${left} steps left`;
  });
  readonly positions: ConnectedPosition[] = [
    { originX: 'end', originY: 'bottom', overlayX: 'start', overlayY: 'bottom', offsetX: 12 },
    { originX: 'start', originY: 'top', overlayX: 'start', overlayY: 'bottom', offsetY: -8 },
  ];

  constructor() {
    effect(() => {
      if (!this.checklist()) this.open.set(false);
    });
  }

  ngOnInit(): Promise<void> {
    return this.protection.load();
  }

  toggle(): void {
    this.open.update((open) => !open);
  }

  close(): void {
    this.open.set(false);
  }

  closeOnEscape(event: KeyboardEvent): void {
    if (event.key === 'Escape') this.close();
  }
}
