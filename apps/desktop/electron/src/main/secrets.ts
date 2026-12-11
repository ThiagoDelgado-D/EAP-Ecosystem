import { hkdfSync } from "node:crypto";

export interface ShellSecrets {
  databaseKey: string;
  accessTokenSecret: string;
  refreshTokenSecret: string;
}

const SECRET_BYTES = 32;
const ACCESS_TOKEN_LABEL = "cauce/desktop/access-token-secret/v1";
const REFRESH_TOKEN_LABEL = "cauce/desktop/refresh-token-secret/v1";

const derive = (databaseKey: string, label: string): string =>
  Buffer.from(
    hkdfSync("sha256", Buffer.from(databaseKey, "hex"), Buffer.alloc(0), label, SECRET_BYTES),
  ).toString("hex");

export const deriveShellSecrets = (databaseKey: string): ShellSecrets => ({
  databaseKey,
  accessTokenSecret: derive(databaseKey, ACCESS_TOKEN_LABEL),
  refreshTokenSecret: derive(databaseKey, REFRESH_TOKEN_LABEL),
});
