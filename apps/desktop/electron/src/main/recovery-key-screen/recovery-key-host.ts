import type { RecoveryKeyOutcome, RecoveryKeyStatus } from "desktop-channel";
import type {
  RecoveryKeyChallenge,
  RecoveryKeyCheck,
} from "../../screens/recovery-key/contract.js";
import type { RecoveryKey, RecoveryKeyState } from "../recovery-key/index.js";
import {
  challengeFor,
  checkChallenge,
  RECOVERY_KEY_WORDS,
  testChallenge,
} from "./common/recovery-key-challenge.js";
import type { RandomPosition } from "./common/random-position.port.js";

export interface RecoveryKeyWindow {
  focus(): void;
  close(): void;
  onClosed(listener: () => void): void;
}

export interface RecoveryKeyHostDependencies {
  prepare(profileId: string): Promise<RecoveryKeyState>;
  confirm(): void;
  opens(recoveryKey: RecoveryKey, profileId: string): boolean;
  replace(recoveryKey: RecoveryKey, profileId: string): void;
  announceNewRecoveryKey(): void;
  openWindow(): RecoveryKeyWindow;
  randomPosition: RandomPosition;
  generateRecoveryKey(): RecoveryKey;
  readRecoveryKey(typed: string): RecoveryKey | undefined;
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
  test(): Promise<RecoveryKeyOutcome>;
  replace(): Promise<RecoveryKeyOutcome>;
  readonly screen: RecoveryKeyScreenHandlers;
}

export class RecoveryKeyNotShownError extends Error {
  constructor() {
    super("The recovery key isn't being shown.");
    this.name = "RecoveryKeyNotShownError";
  }
}

export class RecoveryKeyCantWaitError extends Error {
  constructor() {
    super(
      "Only the recovery key being shown for the first time can be left for later.",
    );
    this.name = "RecoveryKeyCantWaitError";
  }
}

interface Showing {
  challenge: RecoveryKeyChallenge;
  check(typedWords: unknown): RecoveryKeyCheck;
  onConfirmed(): void;
  window: RecoveryKeyWindow;
  outcome: Promise<RecoveryKeyOutcome>;
  settle(outcome: RecoveryKeyOutcome): void;
}

type ShowingPlan = Pick<Showing, "challenge" | "check" | "onConfirmed">;

const NOT_OPENED: RecoveryKeyCheck = { confirmed: false, wrongPositions: [] };

const typedRecoveryKey = (
  readRecoveryKey: RecoveryKeyHostDependencies["readRecoveryKey"],
  typedWords: unknown,
): RecoveryKey | undefined => {
  if (!Array.isArray(typedWords)) return undefined;
  if (typedWords.length !== RECOVERY_KEY_WORDS) return undefined;
  if (!typedWords.every((word) => typeof word === "string")) return undefined;
  return readRecoveryKey(typedWords.join(" "));
};

export const recoveryKeyHost = (
  dependencies: RecoveryKeyHostDependencies,
): RecoveryKeyHost => {
  let state: RecoveryKeyState | undefined;
  let profileId: string | undefined;
  let showing: Showing | undefined;

  const finish = (outcome: RecoveryKeyOutcome): void => {
    const current = showing;
    if (!current) return;
    showing = undefined;
    current.settle(outcome);
    current.window.close();
  };

  const open = (plan: ShowingPlan): Promise<RecoveryKeyOutcome> => {
    let settle: (outcome: RecoveryKeyOutcome) => void = () => undefined;
    const outcome = new Promise<RecoveryKeyOutcome>((resolve) => {
      settle = resolve;
    });
    const window = dependencies.openWindow();
    const opened: Showing = {
      challenge: plan.challenge,
      check: plan.check,
      onConfirmed: plan.onConfirmed,
      window,
      outcome,
      settle,
    };
    window.onClosed(() => {
      if (showing === opened) finish("closed");
    });
    showing = opened;
    return outcome;
  };

  const showingNow = (): Showing => {
    if (!showing) throw new RecoveryKeyNotShownError();
    return showing;
  };

  const markConfirmed = (): void => {
    state = { status: "confirmed" };
  };

  const alreadyShowing = (): Promise<RecoveryKeyOutcome> | undefined => {
    if (!showing) return undefined;
    showing.window.focus();
    return showing.outcome;
  };

  return {
    prepare: async (preparedProfileId) => {
      state = await dependencies.prepare(preparedProfileId);
      profileId = preparedProfileId;
    },
    status: () => state?.status ?? "none",
    show: () => {
      const current = alreadyShowing();
      if (current) return current;
      if (state?.status !== "pending") {
        return Promise.resolve(state ? "confirmed" : "closed");
      }
      const challenge = challengeFor(
        { randomPosition: dependencies.randomPosition },
        { recoveryKey: state.recoveryKey, mode: "show" },
      );
      return open({
        challenge,
        check: (typedWords) => checkChallenge(challenge, typedWords),
        onConfirmed: () => {
          dependencies.confirm();
          markConfirmed();
          dependencies.announceNewRecoveryKey();
        },
      });
    },
    test: () => {
      const current = alreadyShowing();
      if (current) return current;
      const testedProfileId = profileId;
      if (!testedProfileId) return Promise.resolve("closed");
      return open({
        challenge: testChallenge(),
        check: (typedWords) => {
          const typed = typedRecoveryKey(
            dependencies.readRecoveryKey,
            typedWords,
          );
          if (!typed || !dependencies.opens(typed, testedProfileId)) {
            return NOT_OPENED;
          }
          return { confirmed: true };
        },
        onConfirmed: () => undefined,
      });
    },
    replace: () => {
      const current = alreadyShowing();
      if (current) return current;
      const replacedProfileId = profileId;
      if (!replacedProfileId) return Promise.resolve("closed");
      const newRecoveryKey = dependencies.generateRecoveryKey();
      const challenge = challengeFor(
        { randomPosition: dependencies.randomPosition },
        { recoveryKey: newRecoveryKey, mode: "replace" },
      );
      return open({
        challenge,
        check: (typedWords) => checkChallenge(challenge, typedWords),
        onConfirmed: () => {
          dependencies.replace(newRecoveryKey, replacedProfileId);
          markConfirmed();
          dependencies.announceNewRecoveryKey();
        },
      });
    },
    screen: {
      getChallenge: () => Promise.resolve().then(() => showingNow().challenge),
      confirm: (typedWords) =>
        Promise.resolve().then(() => {
          const current = showingNow();
          const check = current.check(typedWords);
          if (check.confirmed) {
            current.onConfirmed();
            finish("confirmed");
          }
          return check;
        }),
      later: () =>
        Promise.resolve().then(() => {
          if (showingNow().challenge.mode !== "show") {
            throw new RecoveryKeyCantWaitError();
          }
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
