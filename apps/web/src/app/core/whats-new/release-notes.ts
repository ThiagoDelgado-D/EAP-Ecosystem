import type { ReleaseNotes } from './whats-new';

export const RELEASE_NOTES: readonly ReleaseNotes[] = [
  {
    version: '1.0.0',
    title: 'Cauce on your computer',
    points: [
      'Cauce runs as an app, and your data stays on this computer, encrypted.',
      "A 12-word recovery key opens your data if this computer can't.",
      'Your backups also go to a second folder you choose.',
      'On a new computer, you can bring your data back from a backup.',
      'Cauce updates itself and asks before restarting.',
    ],
  },
];
