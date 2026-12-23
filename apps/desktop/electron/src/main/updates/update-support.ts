export const updatesInPlaceWork = (
  packaged: boolean,
  platform: NodeJS.Platform,
  environment: NodeJS.ProcessEnv,
): boolean =>
  packaged &&
  (platform === "win32" || (platform === "linux" && !!environment.APPIMAGE));
