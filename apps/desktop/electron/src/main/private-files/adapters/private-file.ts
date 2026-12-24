import { mkdirSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

export const writePrivateFile = (file: string, contents: string): void => {
  mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
  const temporaryFile = `${file}.tmp`;
  writeFileSync(temporaryFile, contents, { mode: 0o600 });
  renameSync(temporaryFile, file);
};
