import { existsSync, readFileSync } from "node:fs";
import { databaseFiles, writePrivateFile } from "../../private-files/index.js";
import type { DatabaseKeyStorage } from "../common/database-key-storage.port.js";

export interface DatabaseKeyLocation {
  keyFile: string;
  databasePath: string;
}

interface StoredKeyFile {
  backend: string;
  encryptedKey: string;
}

export const storedKeyFile = ({
  keyFile,
  databasePath,
}: DatabaseKeyLocation): DatabaseKeyStorage => ({
  hasStoredKey: () => existsSync(keyFile),
  readStoredKey: () => {
    try {
      const { backend, encryptedKey } = JSON.parse(
        readFileSync(keyFile, "utf8"),
      ) as StoredKeyFile;
      return {
        backend,
        encryptedKey: new Uint8Array(Buffer.from(encryptedKey, "base64")),
      };
    } catch {
      return undefined;
    }
  },
  writeStoredKey: ({ backend, encryptedKey }) => {
    const stored: StoredKeyFile = {
      backend,
      encryptedKey: Buffer.from(encryptedKey).toString("base64"),
    };
    writePrivateFile(keyFile, JSON.stringify(stored));
  },
  hasDatabase: () =>
    databaseFiles(databasePath).some((file) => existsSync(file)),
});
