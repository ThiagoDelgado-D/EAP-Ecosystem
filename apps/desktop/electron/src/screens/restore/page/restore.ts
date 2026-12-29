import type { RestoreScreen } from "../contract/restore-screen.js";
import type { RestoreScreenStart } from "../values/start.js";
import { copiesStep, WAY_BACK } from "./copies-step.js";
import { detailsStep } from "./details-step.js";
import { element } from "./dom.js";
import { unlockStep } from "./unlock-step.js";

declare global {
  interface Window {
    cauceRestore: RestoreScreen;
  }
}

type Step = "unlock" | "copies" | "details";

const steps: Record<Step, HTMLElement> = {
  unlock: element("unlock-step"),
  copies: element("copies-step"),
  details: element("details-step"),
};

const titles: Record<Step, HTMLElement> = {
  unlock: element("unlock-title"),
  copies: element("copies-title"),
  details: element("details-title"),
};

const goTo = (step: Step): void => {
  (Object.keys(steps) as Step[]).forEach((name) => {
    steps[name].hidden = name !== step;
  });
  titles[step].focus();
};

const firstStepOf = (start: RestoreScreenStart): Step =>
  start.step === "unlock" ? "unlock" : "copies";

const start = async (): Promise<void> => {
  const screen = window.cauceRestore;
  const begin = await screen.getStart();
  let carriedWords: string[] | null = null;
  const details = detailsStep(
    screen,
    { changeCopy: () => goTo("copies") },
    begin.step === "unlock" ? WAY_BACK.QUIT : WAY_BACK.CLOSE,
  );
  const copies = copiesStep(screen, {
    backToUnlock: () => goTo("unlock"),
    choose: (copy) => {
      goTo("details");
      details.enter(copy, carriedWords);
    },
  });
  if (begin.step === "unlock") {
    unlockStep(screen, begin.cause, {
      restoreInstead: (noCopyOnThisComputer, acceptedWords) => {
        carriedWords = acceptedWords;
        goTo("copies");
        copies.enter({
          suggestedFolder: begin.suggestedFolder,
          noCopyOnThisComputer,
          wayBack: noCopyOnThisComputer ? WAY_BACK.QUIT : WAY_BACK.TO_UNLOCK,
        });
      },
    });
  } else {
    copies.enter({
      suggestedFolder: begin.suggestedFolder,
      noCopyOnThisComputer: false,
      wayBack: WAY_BACK.CLOSE,
    });
  }
  goTo(firstStepOf(begin));
};

await start();
