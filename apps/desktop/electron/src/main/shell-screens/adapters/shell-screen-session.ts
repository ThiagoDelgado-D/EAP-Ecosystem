import { readFile } from "node:fs/promises";
import { protocol, session, type Session } from "electron";
import { SHELL_SCREEN_SCHEME } from "../../../screens/shell-screens.js";
import {
  SHELL_SCREEN_POLICY,
  shellScreenFile,
} from "./shell-screen-protocol.js";

const SHELL_SCREEN_PARTITION = "shell-screens";

export const registerShellScreenScheme = (): void => {
  protocol.registerSchemesAsPrivileged([
    {
      scheme: SHELL_SCREEN_SCHEME,
      privileges: { standard: true, secure: true },
    },
  ]);
};

export const shellScreenSession = (screensFolder: string): Session => {
  const screens = session.fromPartition(SHELL_SCREEN_PARTITION);
  screens.protocol.handle(SHELL_SCREEN_SCHEME, async (request) => {
    const file = shellScreenFile(request.url, screensFolder);
    if (!file) return new Response(null, { status: 404 });
    return new Response(await readFile(file.path), {
      headers: {
        "content-type": file.contentType,
        "content-security-policy": SHELL_SCREEN_POLICY,
      },
    });
  });
  screens.setPermissionRequestHandler((_, __, grant) => grant(false));
  screens.setPermissionCheckHandler(() => false);
  return screens;
};
