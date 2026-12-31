import { describe, expect, it, vi } from "vitest";
import { HOST_EVENTS, HOST_OPERATIONS } from "desktop-channel";
import { hostBridge } from "./host-bridge.js";

describe("hostBridge", () => {
  it("should expose exactly the contract's operations and events", () => {
    const bridge = hostBridge(vi.fn(), vi.fn());

    expect(Object.keys(bridge).sort()).toEqual(
      [...Object.keys(HOST_OPERATIONS), ...Object.keys(HOST_EVENTS)].sort(),
    );
  });

  it("should hand the window only the update status the shell sends", () => {
    let relay: (payload: unknown) => void = () => undefined;
    const stopRelaying = vi.fn();
    const subscribe = vi.fn((_channel: string, listener: typeof relay) => {
      relay = listener;
      return stopRelaying;
    });
    const listener = vi.fn();

    const unsubscribe = hostBridge(vi.fn(), subscribe).onUpdateStatus(listener);
    relay({ state: "ready", version: "1.0.5" });
    unsubscribe();

    expect(subscribe).toHaveBeenCalledWith(
      HOST_EVENTS.onUpdateStatus,
      expect.any(Function),
    );
    expect(listener).toHaveBeenCalledWith({ state: "ready", version: "1.0.5" });
    expect(stopRelaying).toHaveBeenCalledOnce();
  });

  it("should ask for the host's facts on their own channel", async () => {
    const invoke = vi.fn().mockResolvedValue({});

    await hostBridge(invoke, vi.fn()).getHostFacts();

    expect(invoke).toHaveBeenCalledWith(HOST_OPERATIONS.getHostFacts);
  });

  it("should ask for the launch state on its own channel", async () => {
    const invoke = vi.fn().mockResolvedValue({ step: "ready" });

    const launchState = await hostBridge(invoke, vi.fn()).getLaunchState();

    expect(invoke).toHaveBeenCalledWith(HOST_OPERATIONS.getLaunchState);
    expect(launchState).toEqual({ step: "ready" });
  });

  it("should send only the profile's names when creating it", async () => {
    const invoke = vi.fn().mockResolvedValue({ created: true });
    const profileWithExtraField = {
      firstName: "Ludmila",
      lastName: "Szabó",
      email: "unexpected@example.com",
    };

    await hostBridge(invoke, vi.fn()).createProfile(profileWithExtraField);

    expect(invoke).toHaveBeenCalledWith(HOST_OPERATIONS.createProfile, {
      firstName: "Ludmila",
      lastName: "Szabó",
    });
  });

  it("should ask for the recovery key's status on its own channel", async () => {
    const invoke = vi.fn().mockResolvedValue("pending");

    const status = await hostBridge(invoke, vi.fn()).getRecoveryKeyStatus();

    expect(invoke).toHaveBeenCalledWith(HOST_OPERATIONS.getRecoveryKeyStatus);
    expect(status).toBe("pending");
  });

  it("should ask the shell to show the recovery key on its own channel", async () => {
    const invoke = vi.fn().mockResolvedValue("closed");

    const outcome = await hostBridge(invoke, vi.fn()).showRecoveryKey();

    expect(invoke).toHaveBeenCalledWith(HOST_OPERATIONS.showRecoveryKey);
    expect(outcome).toBe("closed");
  });

  it("should ask the shell to test the recovery key on its own channel", async () => {
    const invoke = vi.fn().mockResolvedValue("confirmed");

    const outcome = await hostBridge(invoke, vi.fn()).testRecoveryKey();

    expect(invoke).toHaveBeenCalledWith(HOST_OPERATIONS.testRecoveryKey);
    expect(outcome).toBe("confirmed");
  });

  it("should ask the shell to replace the recovery key on its own channel", async () => {
    const invoke = vi.fn().mockResolvedValue("confirmed");

    const outcome = await hostBridge(invoke, vi.fn()).replaceRecoveryKey();

    expect(invoke).toHaveBeenCalledWith(HOST_OPERATIONS.replaceRecoveryKey);
    expect(outcome).toBe("confirmed");
  });

  it("should ask the shell to choose the second backup folder without sending a path", async () => {
    const invoke = vi.fn().mockResolvedValue({ chosen: true });

    const choice = await hostBridge(invoke, vi.fn()).chooseSecondBackupFolder();

    expect(invoke).toHaveBeenCalledWith(
      HOST_OPERATIONS.chooseSecondBackupFolder,
    );
    expect(choice).toEqual({ chosen: true });
  });
});
