import { wordlist } from "@scure/bip39/wordlists/english.js";
import type { RestoreScreen } from "../contract/restore-screen.js";
import type { UnlockCause, UnlockOutcome } from "../values/unlock.js";
import {
  completionOf,
  RECOVERY_KEY_LENGTH,
  spreadFrom,
  wordProblem,
  wordsFromPaste,
  type WordProblem,
} from "../parts/recovery-words.js";

export interface UnlockStepEvents {
  restoreInstead(noCopyOnThisComputer: boolean): void;
}

interface WordField {
  input: HTMLInputElement;
  suggestion: HTMLElement;
  problem: HTMLElement;
}

const element = <T extends HTMLElement>(id: string): T =>
  document.getElementById(id) as T;

const leadOf = (cause: UnlockCause): string => {
  if (cause.type === "key-unreadable") {
    return "This computer's keystore couldn't give Cauce its key back. This only happens after the system or its password store changed. Your 12 words open your data again.";
  }
  if (cause.type === "key-missing") {
    return "Cauce found your data but not the file with its key. Your 12 words open your data again.";
  }
  return `Cauce's key was saved by the ${cause.savedKeystore} keystore, but this session uses ${cause.currentKeystore}. Open Cauce from the same desktop as before, or type your 12 words to use this one.`;
};

const WORD_PROBLEMS: Record<Exclude<WordProblem, "missing">, string> = {
  unfinished: "Finish this word",
  "not-a-word": "Not a recovery key word",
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

const missingMessage = (missing: number): string =>
  missing === 1
    ? "1 word is still missing."
    : `${missing} words are still missing.`;

const normalized = (typed: string): string => typed.trim().toLowerCase();

const fieldAt = (position: number): HTMLLIElement => {
  const item = document.createElement("li");
  item.className = "word-field";
  const id = `word-${position + 1}`;
  const label = document.createElement("label");
  label.htmlFor = id;
  label.textContent = String(position + 1);
  const input = document.createElement("input");
  input.id = id;
  input.autocomplete = "off";
  input.spellcheck = false;
  input.setAttribute("autocapitalize", "off");
  input.setAttribute("aria-describedby", `${id}-problem`);
  const suggestion = document.createElement("p");
  suggestion.className = "suggestion";
  suggestion.setAttribute("aria-live", "polite");
  const problem = document.createElement("p");
  problem.className = "word-problem";
  problem.id = `${id}-problem`;
  item.append(label, input, suggestion, problem);
  return item;
};

const wordFieldOf = (item: HTMLLIElement): WordField => {
  const [input] = item.getElementsByTagName("input");
  const [suggestion, problem] = item.getElementsByTagName("p");
  return { input, suggestion, problem };
};

export const unlockStep = (
  screen: RestoreScreen,
  cause: UnlockCause,
  events: UnlockStepEvents,
): void => {
  element("unlock-lead").textContent = leadOf(cause);

  const items = Array.from({ length: RECOVERY_KEY_LENGTH }, (_, position) =>
    fieldAt(position),
  );
  element("unlock-fields").replaceChildren(...items);
  const fields = items.map(wordFieldOf);
  const error = element("unlock-error");
  const submit = element<HTMLButtonElement>("unlock-submit");
  const quit = element<HTMLButtonElement>("unlock-quit");

  const typedWords = (): string[] =>
    fields.map(({ input }) => normalized(input.value));

  const showProblem = (field: WordField, problem: WordProblem | null) => {
    const shown = problem === null || problem === "missing" ? null : problem;
    field.problem.textContent = shown ? WORD_PROBLEMS[shown] : "";
    field.input.setAttribute("aria-invalid", String(shown !== null));
  };

  const suggest = (field: WordField): void => {
    const completion = completionOf(normalized(field.input.value), wordlist);
    field.suggestion.textContent = completion ? `→ ${completion} (space)` : "";
  };

  const accept = (field: WordField): boolean => {
    const completion = completionOf(normalized(field.input.value), wordlist);
    if (!completion) return false;
    field.input.value = completion;
    field.suggestion.textContent = "";
    return true;
  };

  const focusAfter = (position: number): void => {
    fields[Math.min(position + 1, RECOVERY_KEY_LENGTH - 1)].input.focus();
  };

  fields.forEach((field, position) => {
    field.input.addEventListener("input", () => {
      showProblem(field, null);
      suggest(field);
    });

    field.input.addEventListener("keydown", (event) => {
      if (event.key !== " " && event.key !== "Enter") return;
      const accepted = accept(field);
      if (event.key === "Enter" && !accepted) return;
      event.preventDefault();
      if (normalized(field.input.value).length > 0) focusAfter(position);
    });

    field.input.addEventListener("blur", () => {
      accept(field);
      field.suggestion.textContent = "";
      const typed = normalized(field.input.value);
      if (typed.length === 0) return;
      showProblem(field, wordProblem(typed, wordlist));
    });

    field.input.addEventListener("paste", (event) => {
      const pasted = wordsFromPaste(event.clipboardData?.getData("text") ?? "");
      if (pasted.length < 2) return;
      event.preventDefault();
      const spread = spreadFrom(typedWords(), position, pasted);
      fields.forEach((each, index) => {
        each.input.value = spread[index];
        showProblem(each, null);
        each.suggestion.textContent = "";
      });
      focusAfter(position + pasted.length - 2);
    });
  });

  const answer = (outcome: UnlockOutcome): void => {
    if (outcome.unlocked) {
      submit.textContent = "Opening Cauce…";
      return;
    }
    if (outcome.problem === "no-copy-on-this-computer") {
      events.restoreInstead(true);
      return;
    }
    error.textContent = UNLOCK_PROBLEMS[outcome.problem];
    if (outcome.problem === "keystore-not-saved") {
      quit.focus();
      return;
    }
    submit.disabled = false;
    fields[0].input.focus();
  };

  element<HTMLFormElement>("unlock").addEventListener("submit", (event) => {
    event.preventDefault();
    error.textContent = "";
    const words = typedWords();

    const missing = words.filter((word) => word.length === 0).length;
    if (missing > 0) {
      error.textContent = missingMessage(missing);
      fields[words.indexOf("")].input.focus();
      return;
    }

    const problems = words.map((word) => wordProblem(word, wordlist));
    problems.forEach((problem, index) => showProblem(fields[index], problem));
    const firstWrong = problems.findIndex((problem) => problem !== null);
    if (firstWrong >= 0) {
      fields[firstWrong].input.focus();
      return;
    }

    submit.disabled = true;
    void screen.unlock(words).then(answer);
  });

  quit.addEventListener("click", () => void screen.quit());
  element("restore-instead").addEventListener("click", () =>
    events.restoreInstead(false),
  );
};
