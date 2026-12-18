import { randomBytes } from "node:crypto";
import type { BackupDetails } from "../backup-details.js";

export const aDatabaseKey = (): string => randomBytes(32).toString("hex");

export const detailsOfALaptop = (): BackupDetails => ({
  appVersion: "1.0.0",
  operatingSystem: "win32",
  computerName: "Zoë's laptop",
  resources: 142,
  focusSessions: 37,
  learningPaths: 3,
  lastActivityAt: new Date().toISOString(),
});
