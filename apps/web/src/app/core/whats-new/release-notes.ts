import type { ReleaseNotes } from './whats-new';

export const RELEASE_NOTES: readonly ReleaseNotes[] = [
  {
    version: '1.0.1',
    title: 'Cauce looks like itself',
    points: [
      'Cauce now has its own icon.',
      'Updates wait for the next time you open Cauce, with a small notice in the sidebar if you want them sooner.',
      'On Linux, the app file is now called Cauce.AppImage and keeps that name from now on.',
    ],
  },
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
