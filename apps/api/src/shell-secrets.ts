import type { ShellSecrets } from "desktop-channel";

export const DESKTOP_DEPLOYMENT = "desktop";
export const SERVER_DEPLOYMENT = "server";

let secretsFromShell: ShellSecrets | undefined;

export const useShellSecrets = (secrets: ShellSecrets | undefined): void => {
  secretsFromShell = secrets;
};

export const shellSecrets = (): ShellSecrets | undefined => secretsFromShell;

export const isDesktopDeployment = (deployment: string | undefined = process.env.DEPLOYMENT): boolean =>
  deployment === DESKTOP_DEPLOYMENT;
