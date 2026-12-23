import { NgTemplateOutlet } from '@angular/common';
import { Component, inject, OnInit } from '@angular/core';
import { DataProtectionStore } from '../data-protection.store';

let nextTitle = 0;

@Component({
  selector: 'app-protect-data-checklist',
  standalone: true,
  imports: [NgTemplateOutlet],
  templateUrl: './protect-data-checklist.component.html',
})
export class ProtectDataChecklistComponent implements OnInit {
  private readonly protection = inject(DataProtectionStore);

  readonly titleId = `protect-data-title-${nextTitle++}`;
  readonly checklist = this.protection.checklist;
  readonly showingRecoveryKey = this.protection.showingRecoveryKey;
  readonly choosingFolder = this.protection.choosingFolder;

  ngOnInit(): Promise<void> {
    return this.protection.load();
  }

  showRecoveryKey(): Promise<void> {
    return this.protection.showRecoveryKey();
  }

  chooseSecondFolder(): Promise<void> {
    return this.protection.chooseSecondFolder();
  }
}
