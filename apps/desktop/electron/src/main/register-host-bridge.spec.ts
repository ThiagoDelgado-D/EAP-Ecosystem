import { beforeEach, describe, expect, it, vi } from "vitest";
import { HOST_OPERATIONS } from "desktop-channel";
import type { BridgeHandlers } from "./host-bridge.js";
import {
  BridgeSenderRefusedError,
  registerHostBridge,
  type BridgeEvent,
  type BridgeRegistry,
} from "./register-host-bridge.js";

type Listener = Parameters<BridgeRegistry["handle"]>[1];

class FakeRegistry implements BridgeRegistry {
  readonly listeners = new Map<string, Listener>();
  readonly registrations: string[] = [];

  handle(channel: string, listener: Listener): void {
    this.registrations.push(channel);
    this.listeners.set(channel, listener);
  }

  invoke(
    channel: string,
    event: BridgeEvent,
    ...args: unknown[]
  ): Promise<unknown> {
    return this.listeners.get(channel)!(event, ...args);
  }
}

const appOrigin = "http://127.0.0.1:51234";
const fromAppWindow: BridgeEvent = {
  senderFrame: { parent: null, url: `${appOrigin}/` },
};

describe("registerHostBridge", () => {
  let registry: FakeRegistry;
  let handlers: BridgeHandlers;
  let currentOrigin: string;

  beforeEach(() => {
    registry = new FakeRegistry();
    handlers = {
      getHostFacts: vi
        .fn()
        .mockResolvedValue({ inPlaceUpdates: false, backups: false }),
      getLaunchState: vi.fn().mockResolvedValue({ step: "ready" }),
      createProfile: vi.fn().mockResolvedValue({ created: true }),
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
