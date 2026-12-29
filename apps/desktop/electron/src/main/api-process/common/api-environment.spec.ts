import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import { apiEnvironment } from "./api-environment.js";
import type { ApiLaunch } from "./api-process.types.js";

const launch: ApiLaunch = {
  entry: "/cauce/api/main.js",
  workingDirectory: "/cauce/api",
  webDist: "/cauce/web",
  databasePath: "/home/learner/.config/Cauce/cauce.db",
};

const databaseKey = randomBytes(32).toString("hex");

describe("apiEnvironment", () => {
  it("should keep the shell's variables, such as the ones Windows needs", () => {
    const shellEnvironment = { SystemRoot: "C:\\Windows", PATH: "/usr/bin" };

    const environment = apiEnvironment(shellEnvironment, launch);

    expect(environment.SystemRoot).toBe(shellEnvironment.SystemRoot);
    expect(environment.PATH).toBe(shellEnvironment.PATH);
  });

  it("should have the API listen on loopback, on a port the system assigns", () => {
    const environment = apiEnvironment({}, launch);

    expect(environment.HOST).toBe("127.0.0.1");
    expect(environment.PORT).toBe("0");
  });

  it("should point the API at the encrypted database and the web client", () => {
    const environment = apiEnvironment({}, launch);

    expect(environment.DB_TYPE).toBe("sqlite");
    expect(environment.DB_PATH).toBe(launch.databasePath);
    expect(environment.WEB_DIST).toBe(launch.webDist);
  });

  it("should run the API in the desktop deployment", () => {
    expect(apiEnvironment({}, launch).DEPLOYMENT).toBe("desktop");
  });

  it.each(["DB_KEY", "JWT_SECRET", "REFRESH_TOKEN_SECRET"])(
    "should never pass %s through the environment",
    (secretVariable) => {
      const environment = apiEnvironment({ [secretVariable]: databaseKey }, launch);

      expect(environment).not.toHaveProperty(secretVariable);
    },
  );

  it("should override a variable the shell already had", () => {
    const environment = apiEnvironment({ HOST: "0.0.0.0", DB_TYPE: "postgres" }, launch);

    expect(environment.HOST).toBe("127.0.0.1");
    expect(environment.DB_TYPE).toBe("sqlite");
  });
});
