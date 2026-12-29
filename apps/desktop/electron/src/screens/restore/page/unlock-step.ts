import type { RestoreScreen } from "../contract/restore-screen.js";
import type { UnlockCause, UnlockOutcome } from "../values/unlock.js";
import { element } from "./dom.js";
import { wordGrid } from "./word-grid.js";

export interface UnlockStepEvents {
  restoreInstead(
    noCopyOnThisComputer: boolean,
    acceptedWords: string[] | null,
  ): void;
}

const leadOf = (cause: UnlockCause): string => {
  if (cause.type === "key-unreadable") {
    return "This computer's keystore couldn't give Cauce its key back. This only happens after the system or its password store changed. Your 12 words open your data again.";
  }
  if (cause.type === "key-missing") {
    return "Cauce found your data but not the file with its key. Your 12 words open your data again.";
  }
  return `Cauce's key was saved by the ${cause.savedKeystore} keystore, but this session uses ${cause.currentKeystore}. Open Cauce from the same desktop as before, or type your 12 words to use this one.`;
};

const UNLOCK_PROBLEMS: Record<
  Exclude<UnlockOutcome, { unlocked: true }>["problem"],
  string
> = {
  "words-unreadable":
    "One of the words is wrong or out of order. Check them against your copy.",
  "words-rejected":
    "These words don't open your data. Check each one against your copy.",
  "no-copy-on-this-computer":
    "This computer doesn't have the copy of the key your words open.",
  "keystore-not-saved":
    "Your words are right, but the keystore didn't save Cauce's key. Open Cauce again; nothing changed.",
};

export const unlockStep = (
  screen: RestoreScreen,
  cause: UnlockCause,
  events: UnlockStepEvents,
): void => {
  element("unlock-lead").textContent = leadOf(cause);

  const grid = wordGrid(element("unlock-fields"), "word");
  const error = element("unlock-error");
  const submit = element<HTMLButtonElement>("unlock-submit");
  const quit = element<HTMLButtonElement>("unlock-quit");

  const answer = (outcome: UnlockOutcome): void => {
    if (outcome.unlocked) {
      submit.textContent = "Opening Cauce…";
      return;
    }
    if (outcome.problem === "no-copy-on-this-computer") {
      events.restoreInstead(true, grid.words());
      return;
    }
    error.textContent = UNLOCK_PROBLEMS[outcome.problem];
    if (outcome.problem === "keystore-not-saved") {
      quit.focus();
      return;
    }
    submit.disabled = false;
    grid.focusFirst();
  };

  element<HTMLFormElement>("unlock").addEventListener("submit", (event) => {
    event.preventDefault();
    error.textContent = "";
    const checked = grid.check();
    if (!checked.ready) {
      error.textContent = checked.message;
      return;
    }

    submit.disabled = true;
    void screen.unlock(grid.words()).then(answer);
  });

  quit.addEventListener("click", () => void screen.quit());
  element("restore-instead").addEventListener("click", () =>
    events.restoreInstead(false, null),
  );
};
