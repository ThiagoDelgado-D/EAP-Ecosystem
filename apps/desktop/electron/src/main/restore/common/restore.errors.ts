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
