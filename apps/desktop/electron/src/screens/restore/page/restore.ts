import type { RestoreScreen } from "../contract/restore-screen.js";
import type { RestoreScreenStart } from "../values/start.js";
import { copiesStep } from "./copies-step.js";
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
  const copies = copiesStep(screen, {
    backToUnlock: () => goTo("unlock"),
    choose: () => goTo("details"),
  });
  if (begin.step === "unlock") {
    unlockStep(screen, begin.cause, {
      restoreInstead: (noCopyOnThisComputer) => {
        goTo("copies");
        copies.enter({
          suggestedFolder: begin.suggestedFolder,
          noCopyOnThisComputer,
          cameFromUnlock: true,
        });
      },
    });
  } else {
    copies.enter({
      suggestedFolder: begin.suggestedFolder,
      noCopyOnThisComputer: begin.noCopyOnThisComputer,
      cameFromUnlock: false,
    });
  }
  goTo(firstStepOf(begin));
};

await start();
