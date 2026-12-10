import { utilityProcess, type UtilityProcess } from "electron";

export type ApiMessage = { type: "listening"; port: number } | { type: "database-key-request" };

export type ShellMessage = { type: "shutdown" } | { type: "database-key"; key: string };

export interface ApiLaunch {
  entry: string;
  workingDirectory: string;
  webDist: string;
  databasePath: string;
}

export interface RunningApi {
  process: UtilityProcess;
  origin: string;
}

export class ApiExitedError extends Error {
  constructor(code: number) {
    super(`The API exited with code ${code} before it started listening`);
    this.name = "ApiExitedError";
  }
}

const LOOPBACK_HOST = "127.0.0.1";

export const apiEnvironment = (
  shellEnvironment: NodeJS.ProcessEnv,
  launch: ApiLaunch,
): NodeJS.ProcessEnv => {
  const environment: NodeJS.ProcessEnv = {
    ...shellEnvironment,
    HOST: LOOPBACK_HOST,
    PORT: "0",
    DB_TYPE: "sqlite",
    DB_PATH: launch.databasePath,
    WEB_DIST: launch.webDist,
  };
  delete environment.DB_KEY;
  return environment;
};

export const startApi = (launch: ApiLaunch, databaseKey: string): Promise<RunningApi> =>
  new Promise((resolve, reject) => {
    const api = utilityProcess.fork(launch.entry, [], {
      serviceName: "Cauce API",
      cwd: launch.workingDirectory,
      env: apiEnvironment(process.env, launch),
      stdio: "inherit",
    });

    const rejectOnExit = (code: number) => reject(new ApiExitedError(code));
    api.once("exit", rejectOnExit);
    api.on("message", (message: ApiMessage) => {
      if (message.type === "database-key-request") {
        const handover: ShellMessage = { type: "database-key", key: databaseKey };
        api.postMessage(handover);
        return;
      }
      api.off("exit", rejectOnExit);
      resolve({ process: api, origin: `http://${LOOPBACK_HOST}:${message.port}` });
    });
  });

export const stopApi = (api: UtilityProcess): Promise<void> =>
  new Promise((resolve) => {
    api.once("exit", () => resolve());
    const shutdown: ShellMessage = { type: "shutdown" };
    api.postMessage(shutdown);
  });
