import type { CookiesSetDetails } from "electron";
import { REFRESH_COOKIE } from "desktop-channel";

export const WINDOW_PARTITION = "cauce-window";

export interface CookieJar {
  set(details: CookiesSetDetails): Promise<void>;
}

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
