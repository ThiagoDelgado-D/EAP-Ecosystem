import { SHELL_SCREEN_SCHEME } from "../shell-screens.js";

export type RecoveryKeyScreenMode = "show" | "test" | "replace";

export interface RecoveryKeyChallenge {
  mode: RecoveryKeyScreenMode;
  words: string[];
  positions: number[];
}

export type RecoveryKeyCheck =
  | { confirmed: true }
  | { confirmed: false; wrongPositions: number[] };

export interface RecoveryKeyScreen {
  getChallenge(): Promise<RecoveryKeyChallenge>;
  confirm(typedWords: string[]): Promise<RecoveryKeyCheck>;
  later(): Promise<void>;
  cancel(): Promise<void>;
}

export type RecoveryKeyScreenOperation = keyof RecoveryKeyScreen;

export const RECOVERY_KEY_SCREEN_NAME = "cauceRecoveryKey";

export const RECOVERY_KEY_SCREEN_OPERATIONS = {
  getChallenge: "recovery-key:get-challenge",
  confirm: "recovery-key:confirm",
  later: "recovery-key:later",
  cancel: "recovery-key:cancel",
} as const satisfies Record<RecoveryKeyScreenOperation, string>;

export const RECOVERY_KEY_SCREEN = "recovery-key";

export const RECOVERY_KEY_SCREEN_URL = `${SHELL_SCREEN_SCHEME}://${RECOVERY_KEY_SCREEN}/index.html`;
