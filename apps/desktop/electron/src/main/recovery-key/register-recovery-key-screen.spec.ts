import { beforeEach, describe, expect, it, vi } from "vitest";
import { RECOVERY_KEY_SCREEN_OPERATIONS } from "../../screens/recovery-key/contract.js";
import type { RecoveryKeyScreenHandlers } from "../recovery-key-screen/recovery-key-host.js";
import type { BridgeEvent } from "../register-host-bridge.js";
import {
  RecoveryKeyScreenSenderRefusedError,
  registerRecoveryKeyScreen,
} from "./register-recovery-key-screen.js";
import { FakeBridgeRegistry } from "../testing/fake-bridge-registry.js";

const fromRecoveryKeyScreen: BridgeEvent = {
  senderFrame: { parent: null, url: "cauce-shell://recovery-key/index.html" },
};

describe("registerRecoveryKeyScreen", () => {
  let registry: FakeBridgeRegistry;
  let handlers: RecoveryKeyScreenHandlers;

  beforeEach(() => {
    registry = new FakeBridgeRegistry();
    handlers = {
      getChallenge: vi.fn().mockResolvedValue({ words: [], positions: [] }),
      confirm: vi.fn().mockResolvedValue({ confirmed: true }),
      later: vi.fn().mockResolvedValue(undefined),
      cancel: vi.fn().mockResolvedValue(undefined),
    };
    registerRecoveryKeyScreen(registry, handlers);
  });

  it("should register exactly one handler per operation of the screen", () => {
    expect([...registry.registrations].sort()).toEqual(
      Object.values(RECOVERY_KEY_SCREEN_OPERATIONS).sort(),
    );
  });

  it("should pass the typed words on to the check", async () => {
    const typedWords = ["timber", "pepper", "almost"];

    const check = await registry.invoke(
      RECOVERY_KEY_SCREEN_OPERATIONS.confirm,
      fromRecoveryKeyScreen,
      typedWords,
    );

    expect(handlers.confirm).toHaveBeenCalledWith(typedWords);
    expect(check).toEqual({ confirmed: true });
  });

  it("should refuse the app's window asking for the words", async () => {
    const fromAppWindow: BridgeEvent = {
      senderFrame: { parent: null, url: "http://127.0.0.1:51234/onboarding" },
    };

    const answer = registry.invoke(
      RECOVERY_KEY_SCREEN_OPERATIONS.getChallenge,
      fromAppWindow,
    );

    await expect(answer).rejects.toBeInstanceOf(
      RecoveryKeyScreenSenderRefusedError,
    );
    expect(handlers.getChallenge).not.toHaveBeenCalled();
  });
});
