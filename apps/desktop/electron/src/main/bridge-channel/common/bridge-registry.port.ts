export interface SenderFrame {
  readonly parent: unknown;
  readonly url: string;
}

export interface BridgeEvent {
  readonly senderFrame: SenderFrame | null;
}

export interface BridgeRegistry {
  handle(
    channel: string,
    listener: (event: BridgeEvent, ...args: unknown[]) => Promise<unknown>,
  ): void;
  removeHandler(channel: string): void;
}
