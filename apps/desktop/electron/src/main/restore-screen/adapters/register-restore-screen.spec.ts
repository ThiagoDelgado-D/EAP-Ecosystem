import { beforeEach, describe, expect, it, vi } from "vitest";
import { RESTORE_SCREEN_OPERATIONS } from "../../../screens/restore/contract/operations.js";
import type { RestoreScreenHandlers } from "../common/restore-screen-host.js";
import {
  FakeBridgeRegistry,
  type BridgeEvent,
} from "../../bridge-channel/index.js";
import {
  RestoreScreenSenderRefusedError,
  registerRestoreScreen,
  type UnregisterRestoreScreen,
} from "./register-restore-screen.js";

const fromRestoreScreen: BridgeEvent = {
  senderFrame: { parent: null, url: "cauce-shell://restore/index.html" },
};

describe("registerRestoreScreen", () => {
  let registry: FakeBridgeRegistry;
  let handlers: RestoreScreenHandlers;
  let unregister: UnregisterRestoreScreen;

  beforeEach(() => {
    registry = new FakeBridgeRegistry();
    handlers = {
      getStart: vi.fn().mockResolvedValue({
        step: "restore",
        suggestedFolder: null,
      }),
      unlock: vi.fn().mockResolvedValue({ unlocked: true }),
      pickFolder: vi.fn().mockResolvedValue(null),
      listCopies: vi
        .fn()
        .mockResolvedValue({ listed: false, problem: "restore-unavailable" }),
      openDetails: vi
        .fn()
        .mockResolvedValue({ opened: false, problem: "words-rejected" }),
      restore: vi.fn().mockResolvedValue({ restored: true, keyKept: true }),
      quit: vi.fn().mockResolvedValue(undefined),
    };
    unregister = registerRestoreScreen(registry, handlers);
  });

  it("should register exactly one handler per operation of the screen", () => {
    expect([...registry.registrations].sort()).toEqual(
      Object.values(RESTORE_SCREEN_OPERATIONS).sort(),
    );
  });

  it("should pass the chosen copy and the typed words on to its details", async () => {
    const copy = "/home/learner/Dropbox/Cauce/cauce-backup-2026-12-20";
    const typedWords = ["meadow", "lantern", "orbit"];

    const outcome = await registry.invoke(
      RESTORE_SCREEN_OPERATIONS.openDetails,
      fromRestoreScreen,
      copy,
      typedWords,
    );

    expect(handlers.openDetails).toHaveBeenCalledWith(copy, typedWords);
    expect(outcome).toEqual({ opened: false, problem: "words-rejected" });
  });

  it("should refuse the app's window asking to restore a copy", async () => {
    const fromAppWindow: BridgeEvent = {
      senderFrame: { parent: null, url: "http://127.0.0.1:51234/settings" },
    };

    const answer = registry.invoke(
      RESTORE_SCREEN_OPERATIONS.restore,
      fromAppWindow,
      "/tmp/cauce-backup-planted",
    );

    await expect(answer).rejects.toBeInstanceOf(
      RestoreScreenSenderRefusedError,
    );
    expect(handlers.restore).not.toHaveBeenCalled();
  });

  it("should refuse the recovery key screen asking for the copies in a folder", async () => {
    const fromRecoveryKeyScreen: BridgeEvent = {
      senderFrame: {
        parent: null,
        url: "cauce-shell://recovery-key/index.html",
      },
    };

    const answer = registry.invoke(
      RESTORE_SCREEN_OPERATIONS.listCopies,
      fromRecoveryKeyScreen,
      "C:\\Users\\learner\\OneDrive\\Cauce",
    );

    await expect(answer).rejects.toBeInstanceOf(
      RestoreScreenSenderRefusedError,
    );
    expect(handlers.listCopies).not.toHaveBeenCalled();
  });

  it("should remove every channel of the screen once unregistered", () => {
    unregister();

    expect([...registry.listeners.keys()]).toEqual([]);
  });
});
