import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import { deriveShellSecrets } from "./derive-shell-secrets.js";
import { FakeDatabaseKeyCrypto } from "./testing/fake-database-key-crypto.js";

describe("deriveShellSecrets", () => {
  it("should derive each token's secret from the database key under its own label", () => {
    const databaseKey = randomBytes(32).toString("hex");
    const crypto = new FakeDatabaseKeyCrypto(databaseKey);

    const { accessTokenSecret, refreshTokenSecret } = deriveShellSecrets(
      { crypto },
      databaseKey,
    );

    expect(accessTokenSecret).toBe(
      crypto.deriveSecret(databaseKey, "cauce/desktop/access-token-secret/v1"),
    );
    expect(refreshTokenSecret).toBe(
      crypto.deriveSecret(databaseKey, "cauce/desktop/refresh-token-secret/v1"),
    );
  });
});
