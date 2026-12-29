import type { UnlockCause } from "./unlock.js";

export type RestoreScreenStart =
  | { step: "unlock"; cause: UnlockCause; suggestedFolder: string | null }
  | { step: "restore"; suggestedFolder: string | null };
