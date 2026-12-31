import { Component, inject, OnInit } from '@angular/core';
import { UpdateNoticeStore } from '../update-notice.store';

@Component({
  selector: 'app-relaunch-notice',
  standalone: true,
  templateUrl: './relaunch-notice.component.html',
})
export class RelaunchNoticeComponent implements OnInit {
  private readonly updates = inject(UpdateNoticeStore);

  readonly readyVersion = this.updates.readyVersion;
  readonly relaunching = this.updates.relaunching;

  ngOnInit(): Promise<void> {
    return this.updates.load();
  }

  relaunch(): Promise<void> {
    return this.updates.relaunch();
  }
}
