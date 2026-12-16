import { DOCUMENT, inject, type Provider } from '@angular/core';
import type { HOST_BRIDGE_NAME, HostBridge } from 'desktop-channel';
import { BrowserHostShell } from './browser-host-shell';
import { deploymentOf } from './deployment';
import { DesktopHostShell } from './desktop-host-shell';
import { HostShell } from './host-shell';

const BRIDGE_NAME: typeof HOST_BRIDGE_NAME = 'cauceHost';

type WindowWithBridge = Partial<Record<typeof BRIDGE_NAME, HostBridge>>;

export const hostShellFor = (document: Document): HostShell => {
  if (deploymentOf(document) !== 'desktop') return new BrowserHostShell();
  const bridge = (document.defaultView as WindowWithBridge | null)?.[BRIDGE_NAME];
  if (!bridge) return new BrowserHostShell();
  return new DesktopHostShell(bridge);
};

export const provideHostShell = (): Provider => ({
  provide: HostShell,
  useFactory: () => hostShellFor(inject(DOCUMENT)),
});
