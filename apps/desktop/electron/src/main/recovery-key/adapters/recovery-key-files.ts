import { existsSync, readFileSync, rmSync } from "node:fs";
import { writePrivateFile } from "../../private-files/index.js";
import type { RecoveryKeyStorage } from "../common/recovery-key-storage.port.js";

export interface RecoveryKeyFiles {
  wrappedKeyFile: string;
  pendingKeyFile: string;
}

interface PendingKeyFile {
  backend: string;
  encryptedSecret: string;
}

const readJsonFile = (file: string): unknown => {
  try {
    return JSON.parse(readFileSync(file, "utf8"));
  } catch {
    return undefined;
  }
};

const isPendingKeyFile = (value: unknown): value is PendingKeyFile => {
  if (typeof value !== "object" || value === null) return false;
  const { backend, encryptedSecret } = value as Record<string, unknown>;
  return typeof backend === "string" && typeof encryptedSecret === "string";
};

export const recoveryKeyFiles = ({
  wrappedKeyFile,
  pendingKeyFile,
}: RecoveryKeyFiles): RecoveryKeyStorage => ({
  hasWrappedKey: () => existsSync(wrappedKeyFile),
  readWrappedKey: () => readJsonFile(wrappedKeyFile),
  writeWrappedKey: (wrapped) =>
    writePrivateFile(wrappedKeyFile, JSON.stringify(wrapped)),
  hasPendingKey: () => existsSync(pendingKeyFile),
  readPendingKey: () => {
    const stored = readJsonFile(pendingKeyFile);
    if (!isPendingKeyFile(stored)) return undefined;
    return {
      backend: stored.backend,
      encryptedSecret: new Uint8Array(
        Buffer.from(stored.encryptedSecret, "base64"),
      ),
    };
  },
  writePendingKey: ({ backend, encryptedSecret }) => {
    const stored: PendingKeyFile = {
      backend,
      encryptedSecret: Buffer.from(encryptedSecret).toString("base64"),
    };
    writePrivateFile(pendingKeyFile, JSON.stringify(stored));
  },
  removePendingKey: () => rmSync(pendingKeyFile, { force: true }),
});
