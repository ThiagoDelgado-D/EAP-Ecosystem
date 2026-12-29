import type { BridgeEvent, BridgeRegistry } from "../bridge-registry.port.js";

type Listener = Parameters<BridgeRegistry["handle"]>[1];

export class FakeBridgeRegistry implements BridgeRegistry {
  readonly listeners = new Map<string, Listener>();
  readonly registrations: string[] = [];

  handle(channel: string, listener: Listener): void {
    this.registrations.push(channel);
    this.listeners.set(channel, listener);
  }

  removeHandler(channel: string): void {
    this.listeners.delete(channel);
  }

  invoke(
    channel: string,
    event: BridgeEvent,
    ...args: unknown[]
  ): Promise<unknown> {
    return this.listeners.get(channel)!(event, ...args);
  }
}
