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
      : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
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

const NOT_OPENED_MESSAGE =
  "These words don't open your data. Check each one against your copy. If you can't find the right words, create a new recovery key.";

const setText = (id: string, text: string): void => {
  element(id).textContent = text;
};

const describeMode = (challenge: RecoveryKeyChallenge): void => {
  if (challenge.mode === "replace") {
    setText("words-eyebrow", "New recovery key");
    setText(
      "words-lead",
      "Then type three of them back. Until you do, your current key stays the one that works.",
    );
    setText("later", "Cancel");
    setText("check-eyebrow", "New recovery key");
  }
  if (challenge.mode === "test") {
    setText("check-eyebrow", "Test your recovery key");
    setText("check-title", "Type your 12 words");
    setText(
      "check-lead",
      "From your copy, in order. Cauce checks that they open your data, the same way it would on a new computer.",
    );
    setText("back", "Cancel");
    setText("confirm", "Test");
  }
};

type Step = "replace" | "words" | "check";

const start = async (): Promise<void> => {
  const screen = window.cauceRecoveryKey;
  const challenge = await screen.getChallenge();
  describeMode(challenge);
  showWords(challenge);
  const inputs = showFields(challenge);
  const steps: Record<Step, HTMLElement> = {
    replace: element("replace-step"),
    words: element("words-step"),
    check: element("check-step"),
  };
  const error = element("check-error");
  const confirm = element<HTMLButtonElement>("confirm");

  const goTo = (step: Step): void => {
    (Object.keys(steps) as Step[]).forEach((name) => {
      steps[name].hidden = name !== step;
    });
    const focusTarget: Record<Step, HTMLElement> = {
      replace: element("replace-continue"),
      words: element("written"),
      check: inputs[0],
    };
    focusTarget[step].focus();
  };

  const firstStep: Record<RecoveryKeyChallenge["mode"], Step> = {
    show: "words",
    replace: "replace",
    test: "check",
  };

  element("replace-continue").addEventListener("click", () => goTo("words"));
  element("replace-cancel").addEventListener(
    "click",
    () => void screen.cancel(),
  );
  element("written").addEventListener("click", () => goTo("check"));
  element("later").addEventListener("click", () => {
    void (challenge.mode === "show" ? screen.later() : screen.cancel());
  });
  element("back").addEventListener("click", () => {
    if (challenge.mode === "test") {
      void screen.cancel();
      return;
    }
    goTo("words");
  });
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
        if (check.wrongPositions.length === 0) {
          error.textContent = NOT_OPENED_MESSAGE;
          inputs[0].focus();
          return;
        }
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

  goTo(firstStep[challenge.mode]);
};

await start();
