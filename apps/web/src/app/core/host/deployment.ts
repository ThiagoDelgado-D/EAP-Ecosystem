export type Deployment = 'desktop' | 'server';

export const DEPLOYMENT_DESCRIPTOR_NAME = 'cauce-deployment';

export const deploymentOf = (document: Document): Deployment => {
  const descriptor = document.querySelector(`meta[name="${DEPLOYMENT_DESCRIPTOR_NAME}"]`);
  if (descriptor?.getAttribute('content') !== 'desktop') return 'server';
  return 'desktop';
};
