import { describe, expect, it, vi } from "vitest";
import type { ApiLaunch } from "../common/api-process.types.js";

const electron = vi.hoisted(() => ({ fork: vi.fn() }));

vi.mock("electron", () => ({ utilityProcess: { fork: electron.fork } }));

const { utilityProcessLauncher } =
  await import("./utility-process-launcher.js");

const installedLaunch: ApiLaunch = {
  entry: "/opt/Cauce/resources/api/main.js",
  workingDirectory: "/opt/Cauce/resources/api",
  webDist: "/opt/Cauce/resources/web",
  databasePath: "/home/estudiante/.config/Cauce/cauce.db",
};

describe("utilityProcessLauncher", () => {
  it("should fork the API from its entry, in its working directory, with the environment it is given", () => {
    const environment = { HOST: "127.0.0.1", PORT: "0" };

    utilityProcessLauncher.launch(installedLaunch, environment);

    expect(electron.fork).toHaveBeenCalledWith(installedLaunch.entry, [], {
      serviceName: "Cauce API",
      cwd: installedLaunch.workingDirectory,
      env: environment,
      stdio: "inherit",
    });
  });

  it("should hand back the process it forked", () => {
    const forkedProcess = { pid: 4_242 };
    electron.fork.mockReturnValueOnce(forkedProcess);

    expect(utilityProcessLauncher.launch(installedLaunch, {})).toBe(
      forkedProcess,
    );
  });
});
