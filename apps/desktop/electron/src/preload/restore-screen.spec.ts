import { describe, expect, it, vi } from "vitest";
import { RESTORE_SCREEN_OPERATIONS } from "../screens/restore/contract/operations.js";
import { restoreScreen } from "./restore-screen.js";

describe("restoreScreen", () => {
  it("should expose exactly the screen's operations", () => {
    expect(Object.keys(restoreScreen(vi.fn())).sort()).toEqual(
      Object.keys(RESTORE_SCREEN_OPERATIONS).sort(),
    );
  });

  it("should ask how the screen starts on its own channel", async () => {
    const invoke = vi.fn().mockResolvedValue({
      step: "restore",
      noCopyOnThisComputer: false,
      suggestedFolder: null,
    });

    await restoreScreen(invoke).getStart();

    expect(invoke).toHaveBeenCalledWith(RESTORE_SCREEN_OPERATIONS.getStart);
  });

  it("should send the words typed to unlock as text", async () => {
    const invoke = vi.fn().mockResolvedValue({ unlocked: true });
    const typedWithANumber = ["harbor", 12, "violet"] as unknown as string[];

    await restoreScreen(invoke).unlock(typedWithANumber);

    expect(invoke).toHaveBeenCalledWith(RESTORE_SCREEN_OPERATIONS.unlock, [
      "harbor",
      "12",
      "violet",
    ]);
  });

  it("should send the folder to list as text", async () => {
    const invoke = vi
      .fn()
      .mockResolvedValue({ listed: false, problem: "restore-unavailable" });
    const folderAsAnObject = {
      path: "/home/learner/Sync",
    } as unknown as string;

    await restoreScreen(invoke).listCopies(folderAsAnObject);

    expect(invoke).toHaveBeenCalledWith(
      RESTORE_SCREEN_OPERATIONS.listCopies,
      "[object Object]",
    );
  });

  it("should send the copy and the words to open its details as text", async () => {
    const invoke = vi
      .fn()
      .mockResolvedValue({ opened: false, problem: "copy-damaged" });
    const copy = "C:\\Users\\learner\\OneDrive\\Cauce\\cauce-backup-2026-12-24";
    const typedWithABoolean = ["ocean", true] as unknown as string[];

    await restoreScreen(invoke).openDetails(copy, typedWithABoolean);

    expect(invoke).toHaveBeenCalledWith(
      RESTORE_SCREEN_OPERATIONS.openDetails,
      copy,
      ["ocean", "true"],
    );
  });

  it("should restore the copy on its own channel", async () => {
    const invoke = vi.fn().mockResolvedValue({ restored: true, keyKept: true });
    const copy = "/home/learner/Dropbox/Cauce/cauce-backup-2026-12-27";

    await restoreScreen(invoke).restore(copy);

    expect(invoke).toHaveBeenCalledWith(
      RESTORE_SCREEN_OPERATIONS.restore,
      copy,
    );
  });

  it("should pick a folder and quit on their own channels", async () => {
    const invoke = vi.fn().mockResolvedValue(null);
    const screen = restoreScreen(invoke);

    await screen.pickFolder();
    await screen.quit();

    expect(invoke.mock.calls).toEqual([
      [RESTORE_SCREEN_OPERATIONS.pickFolder],
      [RESTORE_SCREEN_OPERATIONS.quit],
    ]);
  });
});
