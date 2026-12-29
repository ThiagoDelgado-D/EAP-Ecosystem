import type { RestoreScreenOperation } from "./restore-screen.js";

export const RESTORE_SCREEN_OPERATIONS = {
  getStart: "restore:get-start",
  unlock: "restore:unlock",
  pickFolder: "restore:pick-folder",
  listCopies: "restore:list-copies",
  openDetails: "restore:open-details",
  restore: "restore:restore",
  quit: "restore:quit",
} as const satisfies Record<RestoreScreenOperation, string>;
