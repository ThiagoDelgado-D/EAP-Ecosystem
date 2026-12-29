import type { RecoveredBackup } from "../../restore/index.js";

export type CopyPlacing =
  | { placed: true; keyKept: boolean }
  | {
      placed: false;
      problem:
        | "copy-damaged"
        | "made-by-newer-cauce"
        | "not-placed"
        | "restore-unavailable";
    };

export interface CopyPlacer {
  place(copy: string, recovered: RecoveredBackup): Promise<CopyPlacing>;
}
