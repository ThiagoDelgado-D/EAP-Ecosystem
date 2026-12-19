import type { BackupPlaces } from "desktop-channel";

let placesFromShell: BackupPlaces | undefined;

export const useBackupPlaces = (places: BackupPlaces | undefined): void => {
  placesFromShell = places;
};

export const backupPlaces = (): BackupPlaces | undefined => placesFromShell;
