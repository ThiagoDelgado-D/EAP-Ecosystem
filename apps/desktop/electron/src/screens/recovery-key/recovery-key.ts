import type { RecoveryKeyChallenge, RecoveryKeyScreen } from "./contract.js";

declare global {
  interface Window {
    cauceRecoveryKey: RecoveryKeyScreen;
  }
}

const element = <T extends HTMLElement>(id: string): T =>
  document.getElementById(id) as T;

const wrongWordsMessage = (positions: number[]): string => {
  const names = positions.map((position) => `word ${position}`);
  const listed =
    names.length === 1
      ? names[0]
      : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
  const verb = names.length === 1 ? "doesn't" : "don't";
  return `${listed[0].toUpperCase()}${listed.slice(1)} ${verb} match. Check your copy, or go back to the words.`;
};

const showWords = (challenge: RecoveryKeyChallenge): void => {
  const list = element<HTMLOListElement>("words");
  list.replaceChildren(
    ...challenge.words.map((word) => {
      const item = document.createElement("li");
      item.textContent = word;
      return item;
    }),
  );
};

const showFields = (challenge: RecoveryKeyChallenge): HTMLInputElement[] => {
  const inputs = challenge.positions.map((position) => {
    const input = document.createElement("input");
    input.id = `word-${position}`;
    input.autocomplete = "off";
    input.spellcheck = false;
    input.setAttribute("autocapitalize", "off");
    return input;
  });
  element("fields").replaceChildren(
    ...challenge.positions.map((position, index) => {
      const field = document.createElement("div");
      const label = document.createElement("label");
      label.htmlFor = `word-${position}`;
      label.textContent = `Word ${position}`;
      field.append(label, inputs[index]);
      return field;
    }),
  );
  return inputs;
};

const start = async (): Promise<void> => {
  const screen = window.cauceRecoveryKey;
  const challenge = await screen.getChallenge();
  showWords(challenge);
  const inputs = showFields(challenge);
  const wordsStep = element("words-step");
  const checkStep = element("check-step");
  const error = element("check-error");
  const confirm = element<HTMLButtonElement>("confirm");

  const goTo = (step: "words" | "check"): void => {
    wordsStep.hidden = step !== "words";
    checkStep.hidden = step !== "check";
    (step === "words" ? element("written") : inputs[0]).focus();
  };

  element("written").addEventListener("click", () => goTo("check"));
  element("back").addEventListener("click", () => goTo("words"));
  element("later").addEventListener("click", () => void screen.later());
  inputs.forEach((input) =>
    input.addEventListener("input", () =>
      input.removeAttribute("aria-invalid"),
    ),
  );

  element<HTMLFormElement>("check").addEventListener("submit", (event) => {
    event.preventDefault();
    confirm.disabled = true;
    error.textContent = "";
    void screen
      .confirm(inputs.map((input) => input.value))
      .then((check) => {
        if (check.confirmed) return;
        challenge.positions.forEach((position, index) =>
          inputs[index].setAttribute(
            "aria-invalid",
            String(check.wrongPositions.includes(position)),
          ),
        );
        error.textContent = wrongWordsMessage(check.wrongPositions);
        inputs[challenge.positions.indexOf(check.wrongPositions[0])].focus();
      })
      .finally(() => {
        confirm.disabled = false;
      });
  });

  goTo("words");
};

void start();
