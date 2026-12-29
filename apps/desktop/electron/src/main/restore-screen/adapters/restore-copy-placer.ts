import type { Keystore } from "../../keystore/index.js";
import {
  BackupFromNewerVersionError,
  BackupKeyNotKeptError,
  BackupNotPlacedError,
  putBackupInPlace,
  RestoreUnavailableError,
  type PutBackupInPlaceError,
  type RestorePlaces,
} from "../../restore/index.js";
import type { CopyPlacer, CopyPlacing } from "../common/copy-placer.port.js";

export const placingFrom = (
  placed: void | PutBackupInPlaceError,
): CopyPlacing => {
  if (!(placed instanceof Error)) return { placed: true, keyKept: true };
  if (placed instanceof BackupKeyNotKeptError) {
    return { placed: true, keyKept: false };
  }
  if (placed instanceof BackupFromNewerVersionError) {
    return { placed: false, problem: "made-by-newer-cauce" };
  }
  if (placed instanceof RestoreUnavailableError) {
    return { placed: false, problem: "restore-unavailable" };
  }
  if (placed instanceof BackupNotPlacedError) {
    return { placed: false, problem: "not-placed" };
  }
  return { placed: false, problem: "copy-damaged" };
};

export const restoreCopyPlacer = (
  places: RestorePlaces,
  keystore: Keystore,
): CopyPlacer => ({
  place: async (copy, recovered) =>
    placingFrom(await putBackupInPlace(places, keystore, copy, recovered)),
});
