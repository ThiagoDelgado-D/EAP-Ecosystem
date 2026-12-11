import { randomBytes } from "node:crypto";
import { ConfigService } from "@nestjs/config";
import { useShellSecrets } from "../shell-secrets.js";
import { EnvironmentService, MissingShellSecretsError } from "./environment.service.js";

const generateSecret = () => randomBytes(32).toString("hex");

const shellSecretsHandedOver = () => ({
  databaseKey: generateSecret(),
  accessTokenSecret: generateSecret(),
  refreshTokenSecret: generateSecret(),
});

const environmentWith = (variables: Record<string, string>) =>
  new EnvironmentService(new ConfigService(variables));

describe("EnvironmentService", () => {
  afterEach(() => {
    useShellSecrets(undefined);
  });

  describe("in the desktop deployment", () => {
    const desktop = { DEPLOYMENT: "desktop" };

    it("should sign tokens with the secrets the shell handed over", () => {
      const secrets = shellSecretsHandedOver();
      useShellSecrets(secrets);

      const environment = environmentWith(desktop);

      expect(environment.jwtSecret).toBe(secrets.accessTokenSecret);
      expect(environment.refreshTokenSecret).toBe(secrets.refreshTokenSecret);
    });

    it("should ignore token secrets left in the environment", () => {
      const secrets = shellSecretsHandedOver();
      useShellSecrets(secrets);

      const environment = environmentWith({
        ...desktop,
        JWT_SECRET: generateSecret(),
        REFRESH_TOKEN_SECRET: generateSecret(),
      });

      expect(environment.jwtSecret).toBe(secrets.accessTokenSecret);
      expect(environment.refreshTokenSecret).toBe(secrets.refreshTokenSecret);
    });

    it("should refuse to start without the shell's secrets", () => {
      expect(() => environmentWith(desktop)).toThrow(MissingShellSecretsError);
    });

    it("should start without Google sign-in configured", () => {
      useShellSecrets(shellSecretsHandedOver());

      expect(() => environmentWith(desktop)).not.toThrow();
    });

    it("should run in neither development nor server production mode", () => {
      useShellSecrets(shellSecretsHandedOver());

      const environment = environmentWith({ ...desktop, NODE_ENV: "development" });

      expect(environment.isDesktop).toBe(true);
      expect(environment.isDevelopment).toBe(false);
      expect(environment.isProduction).toBe(false);
    });
  });

  describe("on a server", () => {
    it("should still require the token secrets from the environment", () => {
      expect(() => environmentWith({ NODE_ENV: "development" })).toThrow("JWT_SECRET");
    });

    it("should not take secrets from a shell it doesn't run under", () => {
      useShellSecrets(shellSecretsHandedOver());
      const serverSecret = generateSecret();

      const environment = environmentWith({
        NODE_ENV: "development",
        JWT_SECRET: serverSecret,
        REFRESH_TOKEN_SECRET: generateSecret(),
      });

      expect(environment.isDesktop).toBe(false);
      expect(environment.jwtSecret).toBe(serverSecret);
    });
  });
});
