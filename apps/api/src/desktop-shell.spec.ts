import { randomBytes, randomUUID } from "node:crypto";
import { EventEmitter } from "node:events";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { jest } from "@jest/globals";
import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { LocalProfileAlreadyExistsError } from "@user/application";
import type { ApiMessage, ShellMessage } from "desktop-channel";
import {
  BackupPlacesTimeoutError,
  connectToShell,
  reportStartupFailure,
  requestBackupPlaces,
  requestSecrets,
  SecretsTimeoutError,
  type ShellPort,
} from "./desktop-shell.js";
import { generateBackupPlaces } from "./backups/testing/backup-fixtures.js";
import type { LocalAccess } from "./local-access.js";

class FakeShellPort implements ShellPort {
  readonly received: ApiMessage[] = [];
  private readonly events = new EventEmitter();

  postMessage(message: ApiMessage): void {
    this.received.push(message);
    this.events.emit("posted", message);
  }

  nextMessage(): Promise<ApiMessage> {
    return new Promise((resolve) => this.events.once("posted", resolve));
  }

  on(event: "message", listener: (event: { data: ShellMessage }) => void): void {
    this.events.on(event, listener);
  }

  send(data: ShellMessage): void {
    this.events.emit("message", { data });
  }
}

const shellBackups = () => ({
  backUpAfterNewRecoveryKey: jest.fn(() => Promise.resolve()),
  useSecondFolder: jest.fn<(folder: string) => void>(),
  backUpIfDue: jest.fn(() => Promise.resolve()),
});

const unusedLocalAccess: LocalAccess = {
  openSession: () => Promise.reject(new Error("not expected in this test")),
  createProfile: () => Promise.reject(new Error("not expected in this test")),
};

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

    connectToShell(app, shell, unusedLocalAccess);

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
    connectToShell(app, shell, unusedLocalAccess);

    shell.send({ type: "shutdown" });
    await closing;

    expect(close).toHaveBeenCalled();
    expect(process.exit).toHaveBeenCalledWith(0);
  });

  it("should answer the shell's session request over the channel", async () => {
    const issuedRefreshToken = randomBytes(32).toString("hex");
    const localProfileId = randomUUID();
    connectToShell(app, shell, {
      ...unusedLocalAccess,
      openSession: () =>
        Promise.resolve({
          refreshToken: issuedRefreshToken,
          profileId: localProfileId,
        }),
    });
    const answering = shell.nextMessage();

    shell.send({ type: "session-request" });

    expect(await answering).toEqual({
      type: "session",
      refreshToken: issuedRefreshToken,
      profileId: localProfileId,
    });
  });

  it("should back up when the shell says a new recovery key was written", () => {
    const backups = shellBackups();
    connectToShell(app, shell, unusedLocalAccess, backups);

    shell.send({ type: "new-recovery-key" });

    expect(backups.backUpAfterNewRecoveryKey).toHaveBeenCalledTimes(1);
  });

  it("should back up into the second folder the learner chose in the shell", () => {
    const chosenCloudFolder = join(tmpdir(), "OneDrive", "Cauce backups");
    const backups = shellBackups();
    connectToShell(app, shell, unusedLocalAccess, backups);

    shell.send({ type: "second-backup-folder", folder: chosenCloudFolder });

    expect(backups.useSecondFolder).toHaveBeenCalledWith(chosenCloudFolder);
  });

  it("should back up right after the shell hands over a second folder", () => {
    const chosenExternalDrive = join(tmpdir(), "media", "usb", "Cauce");
    const backups = shellBackups();
    connectToShell(app, shell, unusedLocalAccess, backups);

    shell.send({ type: "second-backup-folder", folder: chosenExternalDrive });

    expect(backups.backUpIfDue).toHaveBeenCalledTimes(1);
    expect(backups.useSecondFolder.mock.invocationCallOrder[0]).toBeLessThan(
      backups.backUpIfDue.mock.invocationCallOrder[0],
    );
  });

  it("should back up right after it answers the shell with a new profile's session", async () => {
    const backups = shellBackups();
    connectToShell(
      app,
      shell,
      {
        ...unusedLocalAccess,
        createProfile: () =>
          Promise.resolve({
            refreshToken: randomBytes(32).toString("hex"),
            profileId: randomUUID(),
          }),
      },
      backups,
    );
    const answering = shell.nextMessage();

    shell.send({ type: "create-profile", profile: { firstName: "Begoña" } });
    await answering;

    expect(backups.backUpIfDue).toHaveBeenCalledTimes(1);
  });

  it("should not back up when the shell's new profile is refused", async () => {
    const backups = shellBackups();
    connectToShell(
      app,
      shell,
      {
        ...unusedLocalAccess,
        createProfile: () =>
          Promise.resolve(new LocalProfileAlreadyExistsError()),
      },
      backups,
    );
    const answering = shell.nextMessage();

    shell.send({ type: "create-profile", profile: { firstName: "Joaquín" } });
    await answering;

    expect(backups.backUpIfDue).not.toHaveBeenCalled();
  });

  it("should not back up when it only opens the existing profile's session", async () => {
    const backups = shellBackups();
    connectToShell(
      app,
      shell,
      {
        ...unusedLocalAccess,
        openSession: () =>
          Promise.resolve({
            refreshToken: randomBytes(32).toString("hex"),
            profileId: randomUUID(),
          }),
      },
      backups,
    );
    const answering = shell.nextMessage();

    shell.send({ type: "session-request" });
    await answering;

    expect(backups.backUpIfDue).not.toHaveBeenCalled();
  });

  it("should do nothing when the API runs without a shell", () => {
    expect(() => connectToShell(app, undefined)).not.toThrow();
  });
});

describe("requestSecrets", () => {
  it("should ask the shell for its secrets and resolve with the ones it hands over", async () => {
    const shell = new FakeShellPort();
    const handedOverSecrets = {
      databaseKey: randomBytes(32).toString("hex"),
      accessTokenSecret: randomBytes(32).toString("hex"),
      refreshTokenSecret: randomBytes(32).toString("hex"),
    };

    const requesting = requestSecrets(shell);
    shell.send({ type: "secrets", secrets: handedOverSecrets });

    expect(shell.received).toEqual([{ type: "secrets-request" }]);
    await expect(requesting).resolves.toEqual(handedOverSecrets);
  });

  it("should resolve without secrets when the API runs without a shell", async () => {
    await expect(requestSecrets(undefined)).resolves.toBeUndefined();
  });

  it("should give up when the shell doesn't hand its secrets over in time", async () => {
    const silentShell = new FakeShellPort();
    const shortWaitMs = 5;

    await expect(requestSecrets(silentShell, shortWaitMs)).rejects.toBeInstanceOf(
      SecretsTimeoutError,
    );
  });
});

describe("requestBackupPlaces", () => {
  it("should ask the shell where backups go and resolve with the places it hands over", async () => {
    const shell = new FakeShellPort();
    const placesOfThisComputer = generateBackupPlaces();

    const requesting = requestBackupPlaces(shell);
    shell.send({ type: "backup-places", places: placesOfThisComputer });

    expect(shell.received).toEqual([{ type: "backup-places-request" }]);
    await expect(requesting).resolves.toEqual(placesOfThisComputer);
  });

  it("should resolve without places when the API runs without a shell", async () => {
    await expect(requestBackupPlaces(undefined)).resolves.toBeUndefined();
  });

  it("should give up when the shell doesn't say where backups go in time", async () => {
    const silentShell = new FakeShellPort();
    const shortWaitMs = 5;

    await expect(
      requestBackupPlaces(silentShell, shortWaitMs),
    ).rejects.toBeInstanceOf(BackupPlacesTimeoutError);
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
