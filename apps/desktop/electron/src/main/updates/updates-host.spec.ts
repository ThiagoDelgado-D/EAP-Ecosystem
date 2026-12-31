import { beforeEach, describe, expect, it, vi, type Mock } from "vitest";
import { FakeUpdateSource } from "../testing/fake-update-source.js";
import type { UpdateSettings } from "./update-settings-store.js";
import type { UpdateStatus } from "desktop-channel";
import type { DownloadedUpdate } from "./update-source.js";
import {
  DAY_IN_MILLISECONDS,
  updatesHost,
  type UpdatesHostDependencies,
} from "./updates-host.js";

const settle = () => new Promise((resolve) => setTimeout(resolve));

describe("updatesHost", () => {
  const nextVersion = "1.0.1";
  const downloadedInstaller: DownloadedUpdate = {
    version: nextVersion,
    file: "/cache/Cauce-Setup-1.0.1.exe",
    sha512: "announced-by-the-release",
  };

  let source: FakeUpdateSource;
  let settings: {
    checksEnabled: Mock<() => boolean>;
    keepChecks: Mock<(enabled: boolean) => void>;
  };
  let confirmRestart: Mock<(version: string) => Promise<boolean>>;
  let announce: Mock<(status: UpdateStatus) => void>;
  let fileMatches: Mock<(file: string, sha512: string) => boolean>;
  let every: Mock<(milliseconds: number, task: () => void) => void>;
  let dependencies: UpdatesHostDependencies;

  beforeEach(() => {
    source = new FakeUpdateSource();
    settings = {
      checksEnabled: vi.fn(() => true),
      keepChecks: vi.fn(),
    } satisfies UpdateSettings;
    confirmRestart = vi.fn(() => Promise.resolve(false));
    announce = vi.fn();
    fileMatches = vi.fn(() => true);
    every = vi.fn();
    dependencies = {
      supported: true,
      source,
      settings,
      confirmRestart,
      announce,
      fileMatches,
      every,
    };
  });

  const readyToInstall = async () => {
    const host = updatesHost(dependencies);
    source.finishDownload(downloadedInstaller);
    await settle();
    return host;
  };

  describe("where updates in place don't work", () => {
    it("never checks, even when asked to", async () => {
      const host = updatesHost({ ...dependencies, supported: false });

      host.start();
      const status = await host.check();

      expect(status).toEqual({ state: "unsupported" });
      expect(source.check).not.toHaveBeenCalled();
      expect(every).not.toHaveBeenCalled();
    });

    it("leaves the setting alone", async () => {
      await updatesHost({ ...dependencies, supported: false }).setChecks(false);

      expect(settings.keepChecks).not.toHaveBeenCalled();
    });
  });

  describe("checking", () => {
    it("checks at launch and once a day after", async () => {
      updatesHost(dependencies).start();
      await settle();

      expect(source.check).toHaveBeenCalledOnce();
      expect(every).toHaveBeenCalledWith(
        DAY_IN_MILLISECONDS,
        expect.any(Function),
      );
      every.mock.calls[0][1]();
      expect(source.check).toHaveBeenCalledTimes(2);
    });

    it("says it's up to date when there is nothing newer", async () => {
      source.check.mockImplementation(() => {
        source.findNothingNew();
        return Promise.resolve();
      });

      expect(await updatesHost(dependencies).check()).toEqual({
        state: "up-to-date",
      });
    });

    it("downloads a newer version on its own", async () => {
      source.check.mockImplementation(() => {
        source.announce(nextVersion);
        return Promise.resolve();
      });

      expect(await updatesHost(dependencies).check()).toEqual({
        state: "downloading",
        version: nextVersion,
      });
    });

    it("fails quietly without a connection and tries again at the next check", async () => {
      const host = updatesHost(dependencies);
      source.check.mockRejectedValueOnce(new Error("getaddrinfo ENOTFOUND"));

      expect(await host.check()).toEqual({ state: "failed" });
      await host.check();
      expect(source.check).toHaveBeenCalledTimes(2);
    });

    it("isn't left checking when a check ends without an answer", async () => {
      expect(await updatesHost(dependencies).check()).toEqual({
        state: "idle",
      });
    });

    it("doesn't check again while a version is downloading", async () => {
      const host = updatesHost(dependencies);
      source.announce(nextVersion);

      await host.check();

      expect(source.check).not.toHaveBeenCalled();
    });
  });

  describe("turning checks off and on", () => {
    it("stops checking and keeps the choice", async () => {
      const host = updatesHost(dependencies);

      const status = await host.setChecks(false);
      host.start();

      expect(status).toEqual({ state: "off" });
      expect(settings.keepChecks).toHaveBeenCalledWith(false);
      expect(source.check).not.toHaveBeenCalled();
    });

    it("starts off when the learner turned checks off before", () => {
      settings.checksEnabled.mockReturnValue(false);

      expect(updatesHost(dependencies).status()).toEqual({ state: "off" });
    });

    it("checks right away when turned back on", async () => {
      settings.checksEnabled.mockReturnValue(false);
      const host = updatesHost(dependencies);

      await host.setChecks(true);

      expect(settings.keepChecks).toHaveBeenCalledWith(true);
      expect(source.check).toHaveBeenCalledOnce();
    });
  });

  describe("a downloaded version", () => {
    it("is ready, and installed when the app closes without asking anything", async () => {
      const host = await readyToInstall();

      expect(host.status()).toEqual({ state: "ready", version: nextVersion });
      expect(confirmRestart).not.toHaveBeenCalled();
      expect(source.keepInstallOnQuit).toHaveBeenLastCalledWith(true);
      expect(source.installAndRestart).not.toHaveBeenCalled();
    });

    it("tells the window that it's ready", async () => {
      await readyToInstall();

      expect(announce).toHaveBeenLastCalledWith({
        state: "ready",
        version: nextVersion,
      });
    });

    it("restarts into the new version when the learner accepts", async () => {
      confirmRestart.mockResolvedValue(true);
      const host = await readyToInstall();

      await host.restart();

      expect(source.installAndRestart).toHaveBeenCalledOnce();
    });

    it("is discarded when its hash doesn't match the release", async () => {
      fileMatches.mockReturnValue(false);

      const host = await readyToInstall();

      expect(host.status()).toEqual({ state: "failed" });
      expect(announce).toHaveBeenLastCalledWith({ state: "failed" });
      expect(confirmRestart).not.toHaveBeenCalled();
      expect(source.keepInstallOnQuit).toHaveBeenLastCalledWith(false);
    });

    it("isn't installed if it changed between the download and the restart", async () => {
      const host = await readyToInstall();
      fileMatches.mockReturnValue(false);
      confirmRestart.mockResolvedValue(true);

      const outcome = await host.restart();

      expect(outcome).toBe("nothing-to-install");
      expect(source.installAndRestart).not.toHaveBeenCalled();
      expect(host.status()).toEqual({ state: "failed" });
    });

    it("isn't installed on quit if it changed after the download", async () => {
      const host = await readyToInstall();
      fileMatches.mockReturnValue(false);

      host.beforeQuit();

      expect(source.keepInstallOnQuit).toHaveBeenLastCalledWith(false);
    });

    it("is offered again from Settings after the learner chose later", async () => {
      const host = await readyToInstall();
      confirmRestart.mockResolvedValue(true);

      expect(await host.restart()).toBe("restarting");
      expect(source.installAndRestart).toHaveBeenCalledOnce();
    });

    it("opens one restart dialog even when Settings asks while it's open", async () => {
      let answer: (restart: boolean) => void = () => undefined;
      confirmRestart.mockImplementation(
        () => new Promise((resolve) => (answer = resolve)),
      );
      const host = updatesHost(dependencies);
      source.finishDownload(downloadedInstaller);

      const fromSettings = host.restart();
      answer(false);

      expect(await fromSettings).toBe("later");
      expect(confirmRestart).toHaveBeenCalledOnce();
    });

    it("stays ready when a later check fails", async () => {
      const host = await readyToInstall();

      source.fail();

      expect(host.status()).toEqual({ state: "ready", version: nextVersion });
    });

    it("has nothing to install before anything was downloaded", async () => {
      expect(await updatesHost(dependencies).restart()).toBe(
        "nothing-to-install",
      );
    });
  });
});
