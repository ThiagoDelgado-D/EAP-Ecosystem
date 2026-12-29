import { randomBytes, randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it, vi, type Mock } from "vitest";
import type {
  BackupRestoreOutcome,
  HostFacts,
  LocalAccessAnswer,
  RecoveryKeyOutcome,
  RecoveryKeyStatus,
  RestartToUpdateOutcome,
  SecondBackupFolderChoice,
  SuggestedBackups,
  UpdateStatus,
} from "desktop-channel";
import {
  hostBridgeHandlers,
  launchStateFrom,
  LocalAccessUnavailableError,
  type BridgeHandlers,
  type HostBridgeState,
} from "./host-bridge.js";
import {
  LOCAL_ACCESS_TIMEOUT_MS,
  LocalAccessTimeoutError,
  type LocalAccessClient,
} from "./api-process/index.js";

const sessionAnswer = (): LocalAccessAnswer => ({
  type: "session",
  refreshToken: randomBytes(32).toString("hex"),
  profileId: randomUUID(),
});

describe("launchStateFrom", () => {
  it("should ask for a profile when the API has none", () => {
    const launchState = launchStateFrom({ type: "no-profile" });

    expect(launchState).toEqual({ step: "profile-needed" });
  });

  it("should be ready when the API opens the profile's session", () => {
    const launchState = launchStateFrom(sessionAnswer());

    expect(launchState).toEqual({ step: "ready" });
  });

  it("should fail with the API's reason when it can't tell", () => {
    const failure: LocalAccessAnswer = {
      type: "local-access-failed",
      reason: "database is locked",
    };

    expect(() => launchStateFrom(failure)).toThrow(
      new LocalAccessUnavailableError(failure.reason).message,
    );
  });
});

describe("hostBridgeHandlers", () => {
  let localAccess: {
    requestSession: ReturnType<typeof vi.fn>;
    createProfile: ReturnType<typeof vi.fn>;
  };
  let state: HostBridgeState;
  let placeSession: Mock<(refreshToken: string) => Promise<void>>;
  let recoveryKey: {
    prepare: Mock<(profileId: string) => Promise<void>>;
    status: Mock<() => RecoveryKeyStatus>;
    show: Mock<() => Promise<RecoveryKeyOutcome>>;
    test: Mock<() => Promise<RecoveryKeyOutcome>>;
    replace: Mock<() => Promise<RecoveryKeyOutcome>>;
  };
  let chooseSecondBackupFolder: Mock<() => Promise<SecondBackupFolderChoice>>;
  let restoreFromBackup: Mock<() => Promise<BackupRestoreOutcome>>;
  let findSuggestedBackups: Mock<() => SuggestedBackups>;
  let updates: {
    status: Mock<() => UpdateStatus>;
    check: Mock<() => Promise<UpdateStatus>>;
    setChecks: Mock<(enabled: boolean) => Promise<UpdateStatus>>;
    restart: Mock<() => Promise<RestartToUpdateOutcome>>;
  };
  let handlers: BridgeHandlers;
  const packagedOnWindows: HostFacts = {
    inPlaceUpdates: true,
    backups: true,
    appVersion: "1.0.4",
    system: "Windows 10.0.26100 (x64)",
  };

  beforeEach(() => {
    localAccess = { requestSession: vi.fn(), createProfile: vi.fn() };
    state = { launchState: { step: "profile-needed" } };
    placeSession = vi.fn<(refreshToken: string) => Promise<void>>();
    placeSession.mockResolvedValue(undefined);
    recoveryKey = {
      prepare: vi.fn<(profileId: string) => Promise<void>>(),
      status: vi.fn<() => RecoveryKeyStatus>(),
      show: vi.fn<() => Promise<RecoveryKeyOutcome>>(),
      test: vi.fn<() => Promise<RecoveryKeyOutcome>>(),
      replace: vi.fn<() => Promise<RecoveryKeyOutcome>>(),
    };
    recoveryKey.prepare.mockResolvedValue(undefined);
    chooseSecondBackupFolder = vi.fn<() => Promise<SecondBackupFolderChoice>>();
    restoreFromBackup = vi.fn<() => Promise<BackupRestoreOutcome>>();
    findSuggestedBackups = vi.fn<() => SuggestedBackups>();
    updates = {
      status: vi.fn<() => UpdateStatus>(() => ({ state: "idle" })),
      check: vi.fn<() => Promise<UpdateStatus>>(),
      setChecks: vi.fn<(enabled: boolean) => Promise<UpdateStatus>>(),
      restart: vi.fn<() => Promise<RestartToUpdateOutcome>>(),
    };
    handlers = hostBridgeHandlers(
      localAccess as LocalAccessClient,
      state,
      placeSession,
      recoveryKey,
      chooseSecondBackupFolder,
      restoreFromBackup,
      findSuggestedBackups,
      updates,
      packagedOnWindows,
    );
  });

  it("should report what this host can do", async () => {
    const hostFacts = await handlers.getHostFacts();

    expect(hostFacts).toEqual(packagedOnWindows);
  });

  it("should check for updates and restart to install them through the shell", async () => {
    updates.check.mockResolvedValue({ state: "downloading", version: "1.0.2" });
    updates.restart.mockResolvedValue("restarting");

    expect(await handlers.checkForUpdates()).toEqual({
      state: "downloading",
      version: "1.0.2",
    });
    expect(await handlers.restartToUpdate()).toBe("restarting");
  });

  it("should turn update checks off when the window asks with a yes or no", async () => {
    updates.setChecks.mockResolvedValue({ state: "off" });

    expect(await handlers.setUpdateChecks(false)).toEqual({ state: "off" });
    expect(updates.setChecks).toHaveBeenCalledWith(false);
  });

  it("should ignore an update setting that isn't a yes or no", async () => {
    const status = await handlers.setUpdateChecks("false");

    expect(status).toEqual({ state: "idle" });
    expect(updates.setChecks).not.toHaveBeenCalled();
  });

  it("should choose the second backup folder in the shell, ignoring any path the window sends", async () => {
    chooseSecondBackupFolder.mockResolvedValue({ chosen: true });

    const choice = await handlers.chooseSecondBackupFolder("/folder/of/a/script");

    expect(chooseSecondBackupFolder).toHaveBeenCalledWith();
    expect(choice).toEqual({ chosen: true });
  });

  it("should tell the current launch state", async () => {
    const launchState = await handlers.getLaunchState();

    expect(launchState).toEqual({ step: "profile-needed" });
  });

  it("should create the profile and become ready", async () => {
    const profile = { firstName: "Soledad", lastName: "Núñez" };
    localAccess.createProfile.mockResolvedValue(sessionAnswer());

    const creation = await handlers.createProfile(profile);

    expect(localAccess.createProfile).toHaveBeenCalledWith(profile);
    expect(creation).toEqual({ created: true });
    expect(await handlers.getLaunchState()).toEqual({ step: "ready" });
  });

  it("should place the new profile's session in the window", async () => {
    const firstRefreshToken = randomBytes(32).toString("hex");
    localAccess.createProfile.mockResolvedValue({
      type: "session",
      refreshToken: firstRefreshToken,
      profileId: randomUUID(),
    });

    await handlers.createProfile({ firstName: "Ignacio" });

    expect(placeSession).toHaveBeenCalledWith(firstRefreshToken);
  });

  it("should prepare the new profile's recovery key before becoming ready", async () => {
    const createdProfileId = randomUUID();
    localAccess.createProfile.mockResolvedValue({
      type: "session",
      refreshToken: randomBytes(32).toString("hex"),
      profileId: createdProfileId,
    });
    recoveryKey.prepare.mockImplementation(() => {
      expect(state.launchState).toEqual({ step: "profile-needed" });
      return Promise.resolve();
    });

    await handlers.createProfile({ firstName: "Florencia" });

    expect(recoveryKey.prepare).toHaveBeenCalledWith(createdProfileId);
    expect(state.launchState).toEqual({ step: "ready" });
  });

  it("should not prepare a recovery key when the API refuses the profile", async () => {
    localAccess.createProfile.mockResolvedValue({
      type: "profile-refused",
      reason: "profile-exists",
    });

    await handlers.createProfile({ firstName: "Martina" });

    expect(recoveryKey.prepare).not.toHaveBeenCalled();
  });

  it("should tell the recovery key's status", async () => {
    recoveryKey.status.mockReturnValue("pending");

    expect(await handlers.getRecoveryKeyStatus()).toBe("pending");
  });

  it("should test the recovery key and answer with how it ended", async () => {
    recoveryKey.test.mockResolvedValue("confirmed");

    expect(await handlers.testRecoveryKey()).toBe("confirmed");
  });

  it("should replace the recovery key and answer with how it ended", async () => {
    recoveryKey.replace.mockResolvedValue("closed");

    expect(await handlers.replaceRecoveryKey()).toBe("closed");
  });

  it("should show the recovery key and answer with how it ended", async () => {
    recoveryKey.show.mockResolvedValue("later");

    expect(await handlers.showRecoveryKey()).toBe("later");
  });

  it("should pass on the API's refusal and stay waiting for a profile", async () => {
    localAccess.createProfile.mockResolvedValue({
      type: "profile-refused",
      reason: "invalid-name",
    });

    const creation = await handlers.createProfile({ firstName: "   " });

    expect(creation).toEqual({ created: false, reason: "invalid-name" });
    expect(state.launchState).toEqual({ step: "profile-needed" });
    expect(placeSession).not.toHaveBeenCalled();
  });

  it("should refuse a second profile without asking the API", async () => {
    state.launchState = { step: "ready" };

    const creation = await handlers.createProfile({ firstName: "Tomás" });

    expect(creation).toEqual({ created: false, reason: "profile-exists" });
    expect(localAccess.createProfile).not.toHaveBeenCalled();
  });

  it.each([
    ["no profile at all", undefined],
    ["a plain string", "Valentina"],
    ["a first name that isn't text", { firstName: 42 }],
    [
      "a last name that isn't text",
      { firstName: "Valentina", lastName: ["Ríos"] },
    ],
  ])("should refuse %s without asking the API", async (_, malformedProfile) => {
    const creation = await handlers.createProfile(malformedProfile);

    expect(creation).toEqual({ created: false, reason: "invalid-name" });
    expect(localAccess.createProfile).not.toHaveBeenCalled();
  });

  it("should say creating the profile is unavailable when the API doesn't answer", async () => {
    localAccess.createProfile.mockResolvedValue(
      new LocalAccessTimeoutError(LOCAL_ACCESS_TIMEOUT_MS),
    );

    const creation = await handlers.createProfile({ firstName: "Agustín" });

    expect(creation).toEqual({ created: false, reason: "unavailable" });
    expect(state.launchState).toEqual({ step: "profile-needed" });
  });

  it("should restore a backup through the shell while no profile exists", async () => {
    restoreFromBackup.mockResolvedValue({ restored: true });

    const outcome = await handlers.restoreFromBackup();

    expect(restoreFromBackup).toHaveBeenCalledOnce();
    expect(outcome).toEqual({ restored: true });
  });

  it("should pass on the learner leaving the restore screen", async () => {
    restoreFromBackup.mockResolvedValue({
      restored: false,
      reason: "cancelled",
    });

    const outcome = await handlers.restoreFromBackup();

    expect(outcome).toEqual({ restored: false, reason: "cancelled" });
  });

  it("should refuse restoring a backup once the profile exists", async () => {
    state.launchState = { step: "ready" };

    const outcome = await handlers.restoreFromBackup();

    expect(outcome).toEqual({ restored: false, reason: "profile-exists" });
    expect(restoreFromBackup).not.toHaveBeenCalled();
  });

  it("should tell the backups the suggested cloud folder holds while no profile exists", async () => {
    const inOneDrive: SuggestedBackups = {
      found: true,
      folderName: "OneDrive",
      count: 3,
      newestTakenAt: new Date().toISOString(),
    };
    findSuggestedBackups.mockReturnValue(inOneDrive);

    const found = await handlers.findSuggestedBackups();

    expect(found).toEqual(inOneDrive);
  });

  it("should not look for backups once the profile exists", async () => {
    state.launchState = { step: "ready" };

    const found = await handlers.findSuggestedBackups();

    expect(found).toEqual({ found: false });
    expect(findSuggestedBackups).not.toHaveBeenCalled();
  });
});
