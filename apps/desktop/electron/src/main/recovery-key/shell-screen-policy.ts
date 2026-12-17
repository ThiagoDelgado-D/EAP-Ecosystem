import { join } from "node:path";
import { SHELL_SCREEN_SCHEME } from "../../screens/recovery-key/contract.js";
import type { SenderFrame } from "../bridge-sender.js";

export const SHELL_SCREEN_POLICY =
  "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";

const SCREEN_FILE_TYPES: Record<string, string> = {
  "/index.html": "text/html; charset=utf-8",
  "/recovery-key.js": "text/javascript; charset=utf-8",
  "/recovery-key.css": "text/css; charset=utf-8",
};

const RECOVERY_KEY_SCREEN = "recovery-key";

export interface ShellScreenFile {
  path: string;
  contentType: string;
}

const parse = (url: string): URL | undefined => {
  try {
    return new URL(url);
  } catch {
    return undefined;
  }
};

export const shellScreenFile = (
  url: string,
  screensFolder: string,
): ShellScreenFile | undefined => {
  const parsed = parse(url);
  if (!parsed || parsed.protocol !== `${SHELL_SCREEN_SCHEME}:`) {
    return undefined;
  }
  if (parsed.host !== RECOVERY_KEY_SCREEN) return undefined;

  const contentType = SCREEN_FILE_TYPES[parsed.pathname];
  if (!contentType) return undefined;

  return {
    path: join(screensFolder, RECOVERY_KEY_SCREEN, parsed.pathname.slice(1)),
    contentType,
  };
};

export const isFromRecoveryKeyScreen = (
  senderFrame: SenderFrame | null,
): boolean => {
  if (senderFrame === null || senderFrame.parent !== null) return false;
  const parsed = parse(senderFrame.url);
  return (
    parsed?.protocol === `${SHELL_SCREEN_SCHEME}:` &&
    parsed.host === RECOVERY_KEY_SCREEN
  );
};
