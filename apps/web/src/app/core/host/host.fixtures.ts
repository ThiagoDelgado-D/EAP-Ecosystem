import type { HostFacts } from 'desktop-channel';
import { DEPLOYMENT_DESCRIPTOR_NAME } from './deployment';

export const NOTHING_SUPPORTED: HostFacts = { inPlaceUpdates: false, backups: false };

export function describeDeployment(deployment: string) {
  const descriptor = document.createElement('meta');
  descriptor.name = DEPLOYMENT_DESCRIPTOR_NAME;
  descriptor.content = deployment;
  document.head.append(descriptor);
}

export function forgetDeployment() {
  document.head
    .querySelectorAll(`meta[name="${DEPLOYMENT_DESCRIPTOR_NAME}"]`)
    .forEach((descriptor) => descriptor.remove());
}
