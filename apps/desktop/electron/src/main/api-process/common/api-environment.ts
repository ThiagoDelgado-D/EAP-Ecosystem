import type { ApiLaunch, ProcessVariables } from "./api-process.types.js";

export const LOOPBACK_HOST = "127.0.0.1";
const DESKTOP_DEPLOYMENT = "desktop";
const SECRET_VARIABLES = ["DB_KEY", "JWT_SECRET", "REFRESH_TOKEN_SECRET"];

export const apiEnvironment = (
  shellEnvironment: ProcessVariables,
  launch: ApiLaunch,
): Record<string, string | undefined> => {
  const environment: Record<string, string | undefined> = {
    ...shellEnvironment,
    DEPLOYMENT: DESKTOP_DEPLOYMENT,
    HOST: LOOPBACK_HOST,
    PORT: "0",
    DB_TYPE: "sqlite",
    DB_PATH: launch.databasePath,
    WEB_DIST: launch.webDist,
  };
  SECRET_VARIABLES.forEach((secretVariable) => delete environment[secretVariable]);
  return environment;
};
