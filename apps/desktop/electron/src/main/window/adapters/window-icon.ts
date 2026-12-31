import { join } from "node:path";

export const linuxWindowIcon =
  process.platform === "linux"
    ? join(import.meta.dirname, "..", "icon.png")
    : undefined;
