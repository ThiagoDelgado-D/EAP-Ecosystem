export class KeystoreUnavailableError extends Error {
  constructor() {
    super(
      "Cauce couldn't find a keystore to protect its database key. On Linux, install or unlock a Secret Service provider such as GNOME Keyring or KeePassXC, then open Cauce again.",
    );
    this.name = "KeystoreUnavailableError";
  }
}

export class KeystoreChangedError extends Error {
  constructor(
    readonly savedBackend: string,
    readonly currentBackend: string,
  ) {
    super(
      `Cauce's database key is protected by the ${savedBackend} keystore, but this session uses ${currentBackend}. Open Cauce from the same desktop as before, or start it with --password-store=${savedBackend.replaceAll("_", "-")}.`,
    );
    this.name = "KeystoreChangedError";
  }
}

export class DatabaseKeyUnreadableError extends Error {
  constructor() {
    super("Cauce couldn't read its database key from the keystore.");
    this.name = "DatabaseKeyUnreadableError";
  }
}

export class DatabaseKeyMissingError extends Error {
  constructor() {
    super("Cauce found its database but not the key that opens it.");
    this.name = "DatabaseKeyMissingError";
  }
}

export class KeystoreTimeoutError extends Error {
  constructor() {
    super(
      "The keystore didn't answer. If your system asked for a keyring password, unlock it and open Cauce again.",
    );
    this.name = "KeystoreTimeoutError";
  }
}

export class KeystoreNotSavedError extends Error {
  constructor() {
    super(
      "The keystore didn't save the key that protects Cauce's database key. Open Cauce again.",
    );
    this.name = "KeystoreNotSavedError";
  }
}

export class RecoveryKeyRejectedError extends Error {
  constructor() {
    super("These words don't open Cauce's database. Check them and try again.");
    this.name = "RecoveryKeyRejectedError";
  }
}

export class UnlockUnavailableError extends Error {
  constructor() {
    super(
      "Cauce can't unlock its database with the recovery key on this computer, because the copy of its key that the words protect is missing.",
    );
    this.name = "UnlockUnavailableError";
  }
}

export type DatabaseKeyError =
  | KeystoreUnavailableError
  | KeystoreChangedError
  | DatabaseKeyUnreadableError
  | DatabaseKeyMissingError
  | KeystoreTimeoutError
  | KeystoreNotSavedError;
