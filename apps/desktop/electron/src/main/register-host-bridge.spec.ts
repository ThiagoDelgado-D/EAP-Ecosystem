import { beforeEach, describe, expect, it, vi } from "vitest";
import { HOST_OPERATIONS } from "desktop-channel";
import {
  FakeBridgeRegistry,
  type BridgeEvent,
} from "./bridge-channel/index.js";
import type { BridgeHandlers } from "./host-bridge.js";
import {
  BridgeSenderRefusedError,
  registerHostBridge,
} from "./register-host-bridge.js";

const appOrigin = "http://127.0.0.1:51234";
const fromAppWindow: BridgeEvent = {
  senderFrame: { parent: null, url: `${appOrigin}/` },
};

describe("registerHostBridge", () => {
  let registry: FakeBridgeRegistry;
  let handlers: BridgeHandlers;
  let currentOrigin: string;

  beforeEach(() => {
    registry = new FakeBridgeRegistry();
    handlers = {
      getHostFacts: vi.fn().mockResolvedValue({
        inPlaceUpdates: false,
        backups: false,
        appVersion: "1.2.0",
        system: "Linux 6.6.8-arch1-1 (x64)",
      }),
      getLaunchState: vi.fn().mockResolvedValue({ step: "ready" }),
      createProfile: vi.fn().mockResolvedValue({ created: true }),
      getRecoveryKeyStatus: vi.fn().mockResolvedValue("pending"),
      showRecoveryKey: vi.fn().mockResolvedValue("confirmed"),
      testRecoveryKey: vi.fn().mockResolvedValue("confirmed"),
      replaceRecoveryKey: vi.fn().mockResolvedValue("closed"),
      chooseSecondBackupFolder: vi.fn().mockResolvedValue({ chosen: true }),
      restoreFromBackup: vi.fn().mockResolvedValue({
        restored: false,
        reason: "cancelled",
      }),
      findSuggestedBackups: vi.fn().mockResolvedValue({ found: false }),
      getUpdateStatus: vi.fn().mockResolvedValue({ state: "idle" }),
      checkForUpdates: vi.fn().mockResolvedValue({ state: "up-to-date" }),
      setUpdateChecks: vi.fn().mockResolvedValue({ state: "off" }),
      restartToUpdate: vi.fn().mockResolvedValue("later"),
    };
    currentOrigin = appOrigin;
    registerHostBridge(registry, handlers, () => currentOrigin);
  });

  it("should register exactly one handler per operation in the contract", () => {
    const registered = [...registry.registrations].sort();

    expect(registered).toEqual(Object.values(HOST_OPERATIONS).sort());
  });

  it("should pass the window's arguments to the operation's handler", async () => {
    const profile = { firstName: "Bautista" };

    const creation = await registry.invoke(
      HOST_OPERATIONS.createProfile,
      fromAppWindow,
      profile,
    );

    expect(handlers.createProfile).toHaveBeenCalledWith(profile);
    expect(creation).toEqual({ created: true });
  });

  it("should refuse a message from outside the app's window without running the handler", async () => {
    const fromEmbeddedFrame: BridgeEvent = {
      senderFrame: { parent: {}, url: `${appOrigin}/` },
    };

    const answer = registry.invoke(
      HOST_OPERATIONS.getLaunchState,
      fromEmbeddedFrame,
    );

    await expect(answer).rejects.toBeInstanceOf(BridgeSenderRefusedError);
    expect(handlers.getLaunchState).not.toHaveBeenCalled();
  });

  it("should check against the API's current origin, not the one at launch", async () => {
    currentOrigin = "http://127.0.0.1:60123";

    const answer = registry.invoke(HOST_OPERATIONS.getHostFacts, fromAppWindow);

    await expect(answer).rejects.toBeInstanceOf(BridgeSenderRefusedError);
  });
});
