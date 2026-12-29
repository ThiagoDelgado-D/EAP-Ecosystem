import type { RestoreScreen } from "../contract/restore-screen.js";
import type { BackupCopyDetails, DetailsOutcome } from "../values/details.js";
import type { RestoreOutcome } from "../values/restoring.js";
import { WAY_BACK, type ChosenCopy, type WayBack } from "./copies-step.js";
import { element } from "./dom.js";
import { wordGrid } from "./word-grid.js";

export interface DetailsStepEvents {
  changeCopy(): void;
}

export interface DetailsStep {
  enter(copy: ChosenCopy, carriedWords: string[] | null): void;
}

const OPENING_PROBLEMS: Record<
  Exclude<DetailsOutcome, { opened: true }>["problem"],
  string
> = {
  "words-unreadable":
    "One of the words is wrong or out of order. Check them against your copy.",
  "words-rejected":
    "These words don't open this copy. A copy made before you replaced your recovery key needs the words from then.",
  "copy-damaged": "This copy is damaged. Choose another one.",
};

const RESTORING_PROBLEMS: Record<
  Exclude<RestoreOutcome, { restored: true }>["problem"],
  string
> = {
  "copy-damaged": "This copy is damaged. Choose another one.",
  "made-by-newer-cauce":
    "A newer Cauce made this copy. Update Cauce to restore it.",
  "not-placed":
    "Cauce couldn't put this copy in place, and nothing changed. Try again.",
  "restore-unavailable":
    "Cauce can't restore copies right now because part of its install is missing. Reinstall Cauce and try again.",
};

const SYSTEMS: Record<string, string> = {
  win32: "Windows",
  darwin: "macOS",
  linux: "Linux",
};

const onDate = (iso: string): string =>
  new Date(iso).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });

const counted = (count: number, one: string, many: string): string =>
  `${count} ${count === 1 ? one : many}`;

const namesListed = (names: readonly string[]): string =>
  names.length === 1
    ? names[0]
    : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;

const computerOf = (details: BackupCopyDetails): string =>
  details.computerName ?? "A computer Cauce didn't name";

export const detailsStep = (
  screen: RestoreScreen,
  events: DetailsStepEvents,
  wayBack: WayBack,
): DetailsStep => {
  const grid = wordGrid(element("details-fields"), "details-word");
  const words = element<HTMLFormElement>("details-words");
  const openDetails = element<HTMLButtonElement>("open-details");
  const shown = element("details-shown");
  const mixed = element("mixed-computers");
  const error = element("details-error");
  const keyNotKept = element("key-not-kept");
  const change = element<HTMLButtonElement>("change-copy");
  const quit = element<HTMLButtonElement>("details-quit");
  const restore = element<HTMLButtonElement>("restore-copy");

  let chosen: ChosenCopy | null = null;
  let openedWith: string[] | null = null;

  const showWords = (): void => {
    words.hidden = false;
    shown.hidden = true;
    restore.hidden = true;
  };

  const showDetails = (
    details: BackupCopyDetails,
    otherComputerNames: readonly string[],
  ): void => {
    element("fact-computer").textContent = computerOf(details);
    const system = SYSTEMS[details.operatingSystem] ?? details.operatingSystem;
    element("fact-made-by").textContent =
      `Cauce ${details.appVersion} on ${system}`;
    element("fact-holds").textContent = [
      counted(details.resources, "resource", "resources"),
      counted(details.focusSessions, "focus session", "focus sessions"),
      counted(details.learningPaths, "learning path", "learning paths"),
    ].join(", ");
    element("fact-activity").textContent = details.lastActivityAt
      ? onDate(details.lastActivityAt)
      : "Nothing yet";
    mixed.hidden = otherComputerNames.length === 0;
    mixed.textContent = `This folder also holds copies made on ${namesListed(otherComputerNames)}. This one was made on ${computerOf(details)}: check it's the computer you mean to restore.`;
    words.hidden = true;
    shown.hidden = false;
    restore.hidden = false;
    restore.focus();
  };

  const answerOpening = (outcome: DetailsOutcome): void => {
    openDetails.disabled = false;
    if (outcome.opened) {
      showDetails(outcome.details, outcome.otherComputerNames);
      return;
    }
    openedWith = null;
    error.textContent = OPENING_PROBLEMS[outcome.problem];
    if (outcome.problem === "copy-damaged") {
      change.focus();
      return;
    }
    showWords();
    grid.focusFirst();
  };

  const open = (typedWords: string[]): void => {
    if (!chosen) return;
    error.textContent = "";
    openDetails.disabled = true;
    openedWith = typedWords;
    void screen.openDetails(chosen.copy, typedWords).then(answerOpening);
  };

  const answerRestoring = (outcome: RestoreOutcome): void => {
    if (outcome.restored) {
      restore.textContent = "Opening Cauce…";
      keyNotKept.hidden = outcome.keyKept;
      return;
    }
    error.textContent = RESTORING_PROBLEMS[outcome.problem];
    restore.textContent = "Restore this copy";
    restore.disabled = false;
    change.disabled = false;
    quit.disabled = false;
  };

  words.addEventListener("submit", (event) => {
    event.preventDefault();
    error.textContent = "";
    const checked = grid.check();
    if (!checked.ready) {
      error.textContent = checked.message;
      return;
    }
    open(grid.words());
  });

  restore.addEventListener("click", () => {
    if (!chosen || !openedWith) return;
    error.textContent = "";
    restore.disabled = true;
    change.disabled = true;
    quit.disabled = true;
    restore.textContent = "Restoring your copy…";
    void screen
      .restore(chosen.copy)
      .then(answerRestoring)
      .catch(() => answerRestoring({ restored: false, problem: "not-placed" }));
  });

  change.addEventListener("click", () => events.changeCopy());
  quit.textContent = wayBack === WAY_BACK.QUIT ? "Quit" : "Back";
  quit.addEventListener("click", () => void screen.quit());

  return {
    enter: (copy, carriedWords) => {
      chosen = copy;
      openedWith = null;
      error.textContent = "";
      keyNotKept.hidden = true;
      element("chosen-when").textContent = onDate(copy.takenAt);
      element("chosen-detail").textContent = "The copy you chose";
      showWords();
      if (carriedWords) {
        words.hidden = true;
        open(carriedWords);
        return;
      }
      grid.focusFirst();
    },
  };
};
