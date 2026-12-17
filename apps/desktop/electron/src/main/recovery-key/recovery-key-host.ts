import type { RecoveryKeyOutcome, RecoveryKeyStatus } from "desktop-channel";
import type {
  RecoveryKeyChallenge,
  RecoveryKeyCheck,
} from "../../screens/recovery-key/contract.js";
import { challengeFor, checkChallenge } from "./recovery-key-challenge.js";
import type { RecoveryKeyState } from "./recovery-key-store.js";

export interface RecoveryKeyWindow {
  focus(): void;
  close(): void;
  onClosed(listener: () => void): void;
}

export interface RecoveryKeyHostDependencies {
  prepare(profileId: string): Promise<RecoveryKeyState>;
  confirm(): void;
  openWindow(): RecoveryKeyWindow;
}

export interface RecoveryKeyScreenHandlers {
  getChallenge(): Promise<RecoveryKeyChallenge>;
  confirm(typedWords: unknown): Promise<RecoveryKeyCheck>;
  later(): Promise<void>;
  cancel(): Promise<void>;
}

export interface RecoveryKeyHost {
  prepare(profileId: string): Promise<void>;
  status(): RecoveryKeyStatus;
  show(): Promise<RecoveryKeyOutcome>;
  readonly screen: RecoveryKeyScreenHandlers;
}

export class RecoveryKeyNotShownError extends Error {
  constructor() {
    super("The recovery key isn't being shown.");
    this.name = "RecoveryKeyNotShownError";
  }
}

interface Showing {
  challenge: RecoveryKeyChallenge;
  window: RecoveryKeyWindow;
  outcome: Promise<RecoveryKeyOutcome>;
  settle(outcome: RecoveryKeyOutcome): void;
}

export const recoveryKeyHost = (
  dependencies: RecoveryKeyHostDependencies,
): RecoveryKeyHost => {
  let state: RecoveryKeyState | undefined;
  let showing: Showing | undefined;

  const finish = (outcome: RecoveryKeyOutcome): void => {
    const current = showing;
    if (!current) return;
    showing = undefined;
    current.settle(outcome);
    current.window.close();
  };

  const openShowing = (challenge: RecoveryKeyChallenge): Showing => {
    let settle: (outcome: RecoveryKeyOutcome) => void = () => undefined;
    const outcome = new Promise<RecoveryKeyOutcome>((resolve) => {
      settle = resolve;
    });
    const window = dependencies.openWindow();
    const opened: Showing = { challenge, window, outcome, settle };
    window.onClosed(() => {
      if (showing === opened) finish("closed");
    });
    return opened;
  };

  const showingNow = (): Showing => {
    if (!showing) throw new RecoveryKeyNotShownError();
    return showing;
  };

  return {
    prepare: async (profileId) => {
      state = await dependencies.prepare(profileId);
    },
    status: () => state?.status ?? "none",
    show: () => {
      if (showing) {
        showing.window.focus();
        return showing.outcome;
      }
      if (state?.status !== "pending") {
        return Promise.resolve(state ? "confirmed" : "closed");
      }
      showing = openShowing(challengeFor(state.recoveryKey, "show"));
      return showing.outcome;
    },
    screen: {
      getChallenge: () => Promise.resolve().then(() => showingNow().challenge),
      confirm: (typedWords) =>
        Promise.resolve().then(() => {
          const check = checkChallenge(showingNow().challenge, typedWords);
          if (check.confirmed) {
            dependencies.confirm();
            state = { status: "confirmed" };
            finish("confirmed");
          }
          return check;
        }),
      later: () =>
        Promise.resolve().then(() => {
          showingNow();
          finish("later");
        }),
      cancel: () =>
        Promise.resolve().then(() => {
          showingNow();
          finish("closed");
        }),
    },
  };
};
