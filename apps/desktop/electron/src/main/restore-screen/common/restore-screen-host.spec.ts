import { describe, expect, it } from "vitest";
import type { RestoreScreenStart } from "../../../screens/restore/values/start.js";
import { restoreScreenHost } from "./restore-screen-host.js";

const afterPendingWork = (): Promise<"still waiting"> =>
  new Promise((resolve) => setTimeout(() => resolve("still waiting"), 0));

describe("restoreScreenHost", () => {
  it("should open the screen on unlocking when the key can't be read", async () => {
    const start: RestoreScreenStart = {
      step: "unlock",
      cause: { type: "key-unreadable" },
      suggestedFolder: null,
    };

    await expect(
      restoreScreenHost({ start }).screen.getStart(),
    ).resolves.toEqual(start);
  });

  it("should open the screen on restoring when this computer has no copy of the key", async () => {
    const start: RestoreScreenStart = {
      step: "restore",
      noCopyOnThisComputer: true,
      suggestedFolder: "/home/learner/Dropbox/Cauce",
    };

    await expect(
      restoreScreenHost({ start }).screen.getStart(),
    ).resolves.toEqual(start);
  });

  it("should end with quitting when the learner quits", async () => {
    const host = restoreScreenHost({
      start: {
        step: "unlock",
        cause: { type: "key-missing" },
        suggestedFolder: null,
      },
    });

    await host.screen.quit();

    await expect(host.ended).resolves.toEqual({ type: "quit" });
  });

  it("should not end before the learner does anything", async () => {
    const host = restoreScreenHost({
      start: {
        step: "unlock",
        cause: { type: "key-missing" },
        suggestedFolder: null,
      },
    });

    await expect(Promise.race([host.ended, afterPendingWork()])).resolves.toBe(
      "still waiting",
    );
  });
});
