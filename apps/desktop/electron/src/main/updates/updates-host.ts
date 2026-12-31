import type { RestartToUpdateOutcome, UpdateStatus } from "desktop-channel";
import type { UpdateSettings } from "./update-settings-store.js";
import type { DownloadedUpdate, UpdateSource } from "./update-source.js";

export const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000;

export interface UpdatesHostDependencies {
  supported: boolean;
  source: UpdateSource;
  settings: UpdateSettings;
  confirmRestart(version: string): Promise<boolean>;
  announce(status: UpdateStatus): void;
  fileMatches(file: string, sha512: string): boolean;
  every(milliseconds: number, task: () => void): void;
}

export interface UpdatesHost {
  start(): void;
  status(): UpdateStatus;
  check(): Promise<UpdateStatus>;
  setChecks(enabled: boolean): Promise<UpdateStatus>;
  restart(): Promise<RestartToUpdateOutcome>;
  beforeQuit(): void;
}

const initialStatus = (
  supported: boolean,
  checksEnabled: boolean,
): UpdateStatus => {
  if (!supported) return { state: "unsupported" };
  if (!checksEnabled) return { state: "off" };
  return { state: "idle" };
};

export const updatesHost = (
  dependencies: UpdatesHostDependencies,
): UpdatesHost => {
  const { supported, source, settings } = dependencies;
  let checksEnabled = settings.checksEnabled();
  let downloaded: DownloadedUpdate | undefined;
  let askingToRestart: Promise<RestartToUpdateOutcome> | undefined;
  let current = initialStatus(supported, checksEnabled);

  const become = (status: UpdateStatus): UpdateStatus => {
    current = status;
    dependencies.announce(status);
    return current;
  };

  const active = (): boolean => supported && checksEnabled;
  const busy = (): boolean =>
    current.state === "checking" ||
    current.state === "downloading" ||
    current.state === "ready";

  const verified = (): boolean => {
    if (!downloaded) return false;
    if (dependencies.fileMatches(downloaded.file, downloaded.sha512)) {
      return true;
    }
    downloaded = undefined;
    source.keepInstallOnQuit(false);
    become({ state: "failed" });
    return false;
  };

  const askToRestart = async (
    version: string,
  ): Promise<RestartToUpdateOutcome> => {
    if (!(await dependencies.confirmRestart(version))) return "later";
    if (!verified()) return "nothing-to-install";
    source.installAndRestart();
    return "restarting";
  };

  const offerRestart = (version: string): Promise<RestartToUpdateOutcome> => {
    askingToRestart ??= askToRestart(version).finally(() => {
      askingToRestart = undefined;
    });
    return askingToRestart;
  };

  source.onAvailable((version) => {
    become({ state: "downloading", version });
  });
  source.onUpToDate(() => {
    become({ state: "up-to-date" });
  });
  source.onFailed(() => {
    if (current.state !== "ready") become({ state: "failed" });
  });
  source.onDownloaded((update) => {
    downloaded = update;
    if (!verified()) return;
    source.keepInstallOnQuit(true);
    become({ state: "ready", version: update.version });
    void offerRestart(update.version);
  });

  const check = async (): Promise<UpdateStatus> => {
    if (!active() || busy()) return current;
    become({ state: "checking" });
    try {
      await source.check();
      if (current.state === "checking") become({ state: "idle" });
    } catch {
      if (current.state === "checking") become({ state: "failed" });
    }
    return current;
  };

  return {
    start: () => {
      if (!supported) return;
      void check();
      dependencies.every(DAY_IN_MILLISECONDS, () => void check());
    },
    status: () => current,
    check,
    setChecks: async (enabled) => {
      if (!supported) return current;
      settings.keepChecks(enabled);
      checksEnabled = enabled;
      if (!enabled) {
        if (current.state !== "ready") become({ state: "off" });
        return current;
      }
      if (current.state === "off") become({ state: "idle" });
      return check();
    },
    restart: () => {
      if (current.state !== "ready") {
        return Promise.resolve<RestartToUpdateOutcome>("nothing-to-install");
      }
      return offerRestart(current.version);
    },
    beforeQuit: () => {
      if (current.state === "ready") verified();
    },
  };
};
