import { REFRESH_COOKIE } from "desktop-channel";
import type { CookieJar } from "../common/cookie-jar.port.js";

export const WINDOW_PARTITION = "cauce-window";

export const placeRefreshCookie = (
  cookies: CookieJar,
  appOrigin: string,
  refreshToken: string,
): Promise<void> =>
  cookies.set({
    url: `${appOrigin}${REFRESH_COOKIE.path}`,
    name: REFRESH_COOKIE.name,
    value: refreshToken,
    path: REFRESH_COOKIE.path,
    httpOnly: true,
    sameSite: "strict",
  });
