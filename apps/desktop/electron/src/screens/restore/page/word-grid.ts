import { wordlist } from "@scure/bip39/wordlists/english.js";
import {
  completionOf,
  RECOVERY_KEY_LENGTH,
  spreadFrom,
  wordProblem,
  wordsFromPaste,
  type WordProblem,
} from "../parts/recovery-words.js";

export type WordGridCheck = { ready: true } | { ready: false; message: string };

export interface WordGrid {
  words(): string[];
  check(): WordGridCheck;
  focusFirst(): void;
}

interface WordField {
  input: HTMLInputElement;
  suggestion: HTMLElement;
  problem: HTMLElement;
}

const WORD_PROBLEMS: Record<Exclude<WordProblem, "missing">, string> = {
  unfinished: "Finish this word",
  "not-a-word": "Not a recovery key word",
};

const missingMessage = (missing: number): string =>
  missing === 1
    ? "1 word is still missing."
    : `${missing} words are still missing.`;

const normalized = (typed: string): string => typed.trim().toLowerCase();

const fieldAt = (idPrefix: string, position: number): HTMLLIElement => {
  const item = document.createElement("li");
  item.className = "word-field";
  const id = `${idPrefix}-${position + 1}`;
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

export const wordGrid = (list: HTMLElement, idPrefix: string): WordGrid => {
  const items = Array.from({ length: RECOVERY_KEY_LENGTH }, (_, position) =>
    fieldAt(idPrefix, position),
  );
  list.replaceChildren(...items);
  const fields = items.map(wordFieldOf);

  const words = (): string[] =>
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
      const spread = spreadFrom(words(), position, pasted);
      fields.forEach((each, index) => {
        each.input.value = spread[index];
        showProblem(each, null);
        each.suggestion.textContent = "";
      });
      focusAfter(position + pasted.length - 2);
    });
  });

  const check = (): WordGridCheck => {
    const typed = words();

    const missing = typed.filter((word) => word.length === 0).length;
    if (missing > 0) {
      fields[typed.indexOf("")].input.focus();
      return { ready: false, message: missingMessage(missing) };
    }

    const problems = typed.map((word) => wordProblem(word, wordlist));
    problems.forEach((problem, index) => showProblem(fields[index], problem));
    const firstWrong = problems.findIndex((problem) => problem !== null);
    if (firstWrong >= 0) {
      fields[firstWrong].input.focus();
      return { ready: false, message: "" };
    }
    return { ready: true };
  };

  return { words, check, focusFirst: () => fields[0].input.focus() };
};
