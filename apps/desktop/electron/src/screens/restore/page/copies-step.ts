import type { RestoreScreen } from "../contract/restore-screen.js";
import type {
  BackupCopyRow,
  CopiesInFolder,
  CopyBlock,
} from "../values/copies.js";
import { copyListOf, shownAtFirst } from "../parts/copy-list.js";
import { element } from "./dom.js";

export type ChosenCopy = Extract<BackupCopyRow, { readable: true }>;

export const WAY_BACK = {
  TO_UNLOCK: "to-unlock",
  QUIT: "quit",
  CLOSE: "close",
} as const;

export type WayBack = (typeof WAY_BACK)[keyof typeof WAY_BACK];

export interface CopiesStepEntry {
  suggestedFolder: string | null;
  noCopyOnThisComputer: boolean;
  wayBack: WayBack;
}

export interface CopiesStepEvents {
  backToUnlock(): void;
  choose(copy: ChosenCopy): void;
}

export interface CopiesStep {
  enter(entry: CopiesStepEntry): void;
}

const REASONS: Record<ChosenCopy["reason"], string> = {
  daily: "Daily copy",
  "before-migrating": "Made before an update",
  "new-recovery-key": "Made with a new recovery key",
  "by-hand": "Made by hand",
};

const BLOCKS: Record<CopyBlock, string> = {
  "made-by-newer-cauce": "Made by a newer Cauce: update Cauce to use it",
  "unknown-version": "Made by a version this Cauce doesn't know",
  "another-profile": "From another profile",
};

const RESTORE_UNAVAILABLE =
  "Cauce can't restore copies right now because part of its install is missing. Reinstall Cauce and try again.";

const copiesCount = (count: number): string =>
  count === 1 ? "1 copy" : `${count} copies`;

const takenOn = (takenAt: string): string =>
  new Date(takenAt).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });

const isUsable = (row: BackupCopyRow): row is ChosenCopy =>
  row.readable && row.blockedBy === null;

const rowTexts = (row: BackupCopyRow): { when: string; detail: string } => {
  if (!row.readable) {
    return { when: "A copy Cauce can't read", detail: "It may be damaged" };
  }
  const detail = row.blockedBy ? BLOCKS[row.blockedBy] : REASONS[row.reason];
  return { when: takenOn(row.takenAt), detail };
};

export const copiesStep = (
  screen: RestoreScreen,
  events: CopiesStepEvents,
): CopiesStep => {
  const path = element("folder-path");
  const summary = element("folder-summary");
  const chooseFolder = element<HTMLButtonElement>("choose-folder");
  const choice = element<HTMLFieldSetElement>("copies-choice");
  const ownCopies = element("own-copies");
  const showOlder = element<HTMLButtonElement>("show-older");
  const otherProfiles = element<HTMLDetailsElement>("other-profiles");
  const otherSummary = element("other-profiles-summary");
  const otherCopies = element("other-copies");
  const empty = element("copies-empty");
  const newer = element("copies-newer");
  const error = element("copies-error");
  const back = element<HTMLButtonElement>("copies-back");
  const proceed = element<HTMLButtonElement>("copies-continue");

  let usable: ChosenCopy[] = [];
  let chosen: string | null = null;
  let showingOlder = false;
  let listedRows: readonly BackupCopyRow[] = [];
  let wayBack: WayBack = WAY_BACK.QUIT;

  const rowOf = (row: BackupCopyRow): HTMLLIElement => {
    const item = document.createElement("li");
    item.className = "copy-row";
    const label = document.createElement("label");
    const radio = document.createElement("input");
    radio.type = "radio";
    radio.name = "copy";
    radio.value = row.copy;
    radio.disabled = !isUsable(row);
    radio.checked = row.copy === chosen;
    radio.addEventListener("change", () => {
      chosen = row.copy;
      proceed.disabled = false;
    });
    const texts = rowTexts(row);
    const text = document.createElement("span");
    text.className = "copy-text";
    const when = document.createElement("span");
    when.className = "copy-when";
    when.textContent = texts.when;
    const detail = document.createElement("span");
    detail.className = "copy-detail";
    detail.textContent = texts.detail;
    text.append(when, detail);
    label.append(radio, text);
    item.append(label);
    return item;
  };

  const showRows = (): void => {
    const list = copyListOf(listedRows);
    const { shown, older } = shownAtFirst(list.ownProfile);
    const ownShown = showingOlder ? list.ownProfile : shown;
    ownCopies.replaceChildren(...ownShown.map(rowOf));
    showOlder.hidden = showingOlder || older === 0;
    showOlder.textContent = `Show ${older} older ${older === 1 ? "copy" : "copies"}`;
    otherProfiles.hidden = list.otherProfiles.length === 0;
    otherSummary.textContent = `Copies from another profile (${list.otherProfiles.length})`;
    otherCopies.replaceChildren(...list.otherProfiles.map(rowOf));
    newer.hidden = !list.allMadeByNewerCauce;
  };

  const showListing = (listing: CopiesInFolder, foundOnItsOwn: boolean) => {
    error.textContent = "";
    if (!listing.listed) {
      error.textContent = RESTORE_UNAVAILABLE;
      return;
    }
    listedRows = listing.copies;
    usable = listing.copies.filter(isUsable);
    chosen = copyListOf(listing.copies).preselected;
    showingOlder = false;

    path.textContent = listing.folder;
    const found = foundOnItsOwn ? "Found on its own · " : "";
    summary.textContent = `${found}${copiesCount(listing.copies.length)}`;
    chooseFolder.textContent = "Choose another folder";
    empty.hidden = listing.copies.length > 0;
    choice.hidden = listing.copies.length === 0;
    proceed.disabled = chosen === null;
    showRows();
  };

  const showNoFolder = (): void => {
    path.textContent = "No folder chosen yet";
    summary.textContent = "";
    chooseFolder.textContent = "Choose folder";
    choice.hidden = true;
    empty.hidden = true;
    newer.hidden = true;
    proceed.disabled = true;
  };

  chooseFolder.addEventListener("click", () => {
    void screen.pickFolder().then((listing) => {
      if (listing) showListing(listing, false);
    });
  });

  showOlder.addEventListener("click", () => {
    showingOlder = true;
    showRows();
  });

  back.addEventListener("click", () => {
    if (wayBack === WAY_BACK.TO_UNLOCK) {
      events.backToUnlock();
      return;
    }
    void screen.quit();
  });

  proceed.addEventListener("click", () => {
    const copy = usable.find((row) => row.copy === chosen);
    if (copy) events.choose(copy);
  });

  return {
    enter: (entry) => {
      const { suggestedFolder, noCopyOnThisComputer } = entry;
      element("copies-no-key").hidden = !noCopyOnThisComputer;
      wayBack = entry.wayBack;
      back.textContent = wayBack === WAY_BACK.QUIT ? "Quit" : "Back";
      showNoFolder();
      if (suggestedFolder === null) return;
      void screen
        .listCopies(suggestedFolder)
        .then((listing) => showListing(listing, true));
    },
  };
};
