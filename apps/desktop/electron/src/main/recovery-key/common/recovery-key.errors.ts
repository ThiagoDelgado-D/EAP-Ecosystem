export class WrappedKeyUnreadableError extends Error {
  constructor() {
    super(
      "Cauce couldn't read the copy of its database key that the recovery key protects.",
    );
    this.name = "WrappedKeyUnreadableError";
  }
}

export class RecoveryKeyMismatchError extends Error {
  constructor() {
    super(
      "This recovery key doesn't open Cauce's database key. Check the words and try again.",
    );
    this.name = "RecoveryKeyMismatchError";
  }
}

export class RecoveryKeyUnprotectedError extends Error {
  constructor() {
    super("Cauce couldn't protect its recovery key with the keystore.");
    this.name = "RecoveryKeyUnprotectedError";
  }
}

export class LocalProfileUnknownError extends Error {
  constructor() {
    super(
      "Cauce couldn't tell which profile its recovery key protects on this computer.",
    );
    this.name = "LocalProfileUnknownError";
  }
}
