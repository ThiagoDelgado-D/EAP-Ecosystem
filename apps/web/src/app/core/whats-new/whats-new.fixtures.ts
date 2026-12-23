import type { ReleaseNotes } from './whats-new';

const notesFor = (version: string, title: string): ReleaseNotes => ({
  version,
  title,
  points: [`What changed in ${version}.`],
});

export const FIRST_RELEASE = notesFor('1.0.0', 'Cauce on your computer');
export const SKIPPED_RELEASE = notesFor('1.0.1', 'Smoother backups');
export const INSTALLED_RELEASE = notesFor('1.0.2', "Today's plan");
export const UPCOMING_RELEASE = notesFor('1.1.0', 'Written ahead of its release');

export const PUBLISHED_NOTES: readonly ReleaseNotes[] = [
  SKIPPED_RELEASE,
  UPCOMING_RELEASE,
  FIRST_RELEASE,
  INSTALLED_RELEASE,
];
