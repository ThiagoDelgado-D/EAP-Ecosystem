import { randomBytes } from "node:crypto";
import { EventEmitter } from "node:events";
import { jest } from "@jest/globals";
import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import {
  connectToShell,
  DatabaseKeyTimeoutError,
  reportStartupFailure,
  requestDatabaseKey,
  type ApiMessage,
  type ShellMessage,
  type ShellPort,
} from "./desktop-shell.js";

class FakeShellPort implements ShellPort {
  readonly received: ApiMessage[] = [];
  private readonly events = new EventEmitter();

  postMessage(message: ApiMessage): void {
    this.received.push(message);
  }

  on(event: "message", listener: (event: { data: ShellMessage }) => void): void {
    this.events.on(event, listener);
  }

  send(data: ShellMessage): void {
    this.events.emit("message", { data });
  }
}

describe("connectToShell", () => {
  let app: INestApplication;
  let shell: FakeShellPort;

  beforeEach(async () => {
    const module = await Test.createTestingModule({}).compile();
    app = module.createNestApplication();
    await app.listen(0, "127.0.0.1");
    shell = new FakeShellPort();
  });

  afterEach(async () => {
    jest.restoreAllMocks();
    await app.close();
  });

  it("should tell the shell the port the operating system assigned", () => {
    const assignedPort = (app.getHttpServer().address() as { port: number }).port;

    connectToShell(app, shell);

    expect(shell.received).toEqual([{ type: "listening", port: assignedPort }]);
  });

  it("should close the API and exit when the shell asks it to shut down", async () => {
    const closing = new Promise<void>((resolve) => {
      jest.spyOn(process, "exit").mockImplementation(() => {
        resolve();
        return undefined as never;
      });
    });
    const close = jest.spyOn(app, "close");
    connectToShell(app, shell);

    shell.send({ type: "shutdown" });
    await closing;

    expect(close).toHaveBeenCalled();
    expect(process.exit).toHaveBeenCalledWith(0);
  });

  it("should do nothing when the API runs without a shell", () => {
    expect(() => connectToShell(app, undefined)).not.toThrow();
  });
});

describe("requestDatabaseKey", () => {
  it("should ask the shell for the key and resolve with the one it hands over", async () => {
    const shell = new FakeShellPort();
    const handedOverKey = randomBytes(32).toString("hex");

    const requesting = requestDatabaseKey(shell);
    shell.send({ type: "database-key", key: handedOverKey });

    expect(shell.received).toEqual([{ type: "database-key-request" }]);
    await expect(requesting).resolves.toBe(handedOverKey);
  });

  it("should resolve without a key when the API runs without a shell", async () => {
    await expect(requestDatabaseKey(undefined)).resolves.toBeUndefined();
  });

  it("should give up when the shell doesn't hand the key over in time", async () => {
    const silentShell = new FakeShellPort();
    const shortWaitMs = 5;

    await expect(requestDatabaseKey(silentShell, shortWaitMs)).rejects.toBeInstanceOf(
      DatabaseKeyTimeoutError,
    );
  });
});

describe("reportStartupFailure", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("should tell the shell why the API couldn't start", () => {
    const shell = new FakeShellPort();
    const migrationFailure = new Error(`migration ${randomBytes(4).toString("hex")} failed`);

    reportStartupFailure(migrationFailure, shell);

    expect(shell.received).toEqual([
      { type: "startup-failed", reason: migrationFailure.message },
    ]);
  });

  it("should exit with an error when the API runs without a shell", () => {
    const exit = jest.spyOn(process, "exit").mockImplementation(() => undefined as never);

    reportStartupFailure(new Error("no database"), undefined);

    expect(exit).toHaveBeenCalledWith(1);
  });
});
