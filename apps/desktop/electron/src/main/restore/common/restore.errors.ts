export class BackupUnusableError extends Error {
  constructor() {
    super(
      "Cauce can't use this backup: it's damaged or incomplete. Choose another copy.",
    );
    this.name = "BackupUnusableError";
  }
}

export class BackupRecoveryKeyMismatchError extends Error {
  constructor() {
    super(
      "This recovery key doesn't open this backup. If you replaced your recovery key after the backup was made, use the words you had then.",
    );
    this.name = "BackupRecoveryKeyMismatchError";
  }
}

export class BackupFromNewerVersionError extends Error {
  constructor() {
    super(
      "This backup was made with a newer version of Cauce. Update Cauce, then restore it.",
    );
    this.name = "BackupFromNewerVersionError";
  }
}

export class RestoreUnavailableError extends Error {
  constructor() {
    super(
      "This installation of Cauce can't restore backups because a file it needs is missing. Reinstall Cauce, then try again.",
    );
    this.name = "RestoreUnavailableError";
  }
}

export class BackupKeyNotKeptError extends Error {
  constructor() {
    super(
      "The backup is in place, but this computer couldn't keep its key. Cauce will ask for your recovery key the next time it starts.",
    );
    this.name = "BackupKeyNotKeptError";
  }
}

export class BackupNotPlacedError extends Error {
  constructor() {
    super(
      "Cauce couldn't put this backup in place, and nothing on this computer changed. Try again.",
    );
    this.name = "BackupNotPlacedError";
  }
}
