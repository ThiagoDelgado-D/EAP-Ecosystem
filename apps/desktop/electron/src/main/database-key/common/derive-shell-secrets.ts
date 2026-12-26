import type { ShellSecrets } from "desktop-channel";
import type { DatabaseKeyCrypto } from "./database-key-crypto.port.js";

const ACCESS_TOKEN_LABEL = "cauce/desktop/access-token-secret/v1";
const REFRESH_TOKEN_LABEL = "cauce/desktop/refresh-token-secret/v1";

export interface DeriveShellSecretsDependencies {
  crypto: DatabaseKeyCrypto;
}

export const deriveShellSecrets = (
  { crypto }: DeriveShellSecretsDependencies,
  databaseKey: string,
): ShellSecrets => ({
  databaseKey,
  accessTokenSecret: crypto.deriveSecret(databaseKey, ACCESS_TOKEN_LABEL),
  refreshTokenSecret: crypto.deriveSecret(databaseKey, REFRESH_TOKEN_LABEL),
});
