import { extname, join } from "node:path";
import { RECOVERY_KEY_SCREEN } from "../../../screens/recovery-key/contract.js";
import { RESTORE_SCREEN } from "../../../screens/restore/contract/address.js";
import { SHELL_SCREEN_SCHEME } from "../../../screens/shell-screens.js";
import type { SenderFrame } from "../../bridge-channel/index.js";

export const SHELL_SCREEN_POLICY =
  "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";

const CONTENT_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
};

const SCREEN_FILES = new Map<string, readonly string[]>([
  [RECOVERY_KEY_SCREEN, ["index.html", "recovery-key.js", "recovery-key.css"]],
  [RESTORE_SCREEN, ["index.html", "restore.js", "restore.css"]],
]);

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
  if (parsed?.protocol !== `${SHELL_SCREEN_SCHEME}:`) {
    return undefined;
  }

  const fileName = parsed.pathname.slice(1);
  if (!SCREEN_FILES.get(parsed.host)?.includes(fileName)) return undefined;

  const contentType = CONTENT_TYPES[extname(fileName)];
  if (!contentType) return undefined;

  return {
    path: join(screensFolder, parsed.host, fileName),
    contentType,
  };
};

export const isFromShellScreen = (
  senderFrame: SenderFrame | null,
  screen: string,
): boolean => {
  if (senderFrame?.parent !== null) return false;
  const parsed = parse(senderFrame.url);
  return (
    parsed?.protocol === `${SHELL_SCREEN_SCHEME}:` && parsed.host === screen
  );
};
