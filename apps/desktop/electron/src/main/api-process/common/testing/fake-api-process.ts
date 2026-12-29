import type { ApiMessage, ShellMessage } from "desktop-channel";
import type { ApiProcess } from "../api-process.port.js";

type MessageListener = (message: ApiMessage) => void;
type ExitListener = (code: number) => void;

export class FakeApiProcess implements ApiProcess {
  readonly received: ShellMessage[] = [];

  killed = false;

  private readonly messageListeners = new Set<MessageListener>();
  private readonly exitListeners = new Set<ExitListener>();

  postMessage(message: ShellMessage): void {
    this.received.push(message);
  }

  on(_event: "message", listener: MessageListener): void {
    this.messageListeners.add(listener);
  }

  once(_event: "exit", listener: ExitListener): void {
    this.exitListeners.add(listener);
  }

  off(
    event: "message" | "exit",
    listener: MessageListener | ExitListener,
  ): void {
    if (event === "message") {
      this.messageListeners.delete(listener as MessageListener);
      return;
    }
    this.exitListeners.delete(listener as ExitListener);
  }

  kill(): void {
    this.killed = true;
  }

  send(message: ApiMessage): void {
    [...this.messageListeners].forEach((listener) => listener(message));
  }

  exit(code: number): void {
    const listeners = [...this.exitListeners];
    this.exitListeners.clear();
    listeners.forEach((listener) => listener(code));
  }

  listensForMessages(): boolean {
    return this.messageListeners.size > 0;
  }
}
