const PASSWORD_STORE_SWITCH = "--password-store";
const SECRET_SERVICE_STORE = "gnome-libsecret";
const KWALLET_DESKTOP = "KDE";

export const preferredPasswordStore = (
  platform: NodeJS.Platform,
  currentDesktop: string | undefined,
  argv: readonly string[],
): string | undefined => {
  if (platform !== "linux") return undefined;
  if (argv.some((argument) => argument.startsWith(PASSWORD_STORE_SWITCH))) return undefined;

  const desktops = (currentDesktop ?? "").split(":").map((name) => name.toUpperCase());
  if (desktops.includes(KWALLET_DESKTOP)) return undefined;

  return SECRET_SERVICE_STORE;
};
