import type { CopiesInFolder } from "../values/copies.js";
import type { DetailsOutcome } from "../values/details.js";
import type { RestoreOutcome } from "../values/restoring.js";
import type { RestoreScreenStart } from "../values/start.js";
import type { UnlockOutcome } from "../values/unlock.js";

export interface RestoreScreen {
  getStart(): Promise<RestoreScreenStart>;
  unlock(typedWords: string[]): Promise<UnlockOutcome>;
  pickFolder(): Promise<CopiesInFolder | null>;
  listCopies(folder: string): Promise<CopiesInFolder>;
  openDetails(copy: string, typedWords: string[]): Promise<DetailsOutcome>;
  restore(copy: string): Promise<RestoreOutcome>;
  quit(): Promise<void>;
}

export type RestoreScreenOperation = keyof RestoreScreen;
