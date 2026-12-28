import { REFRESH_COOKIE } from "desktop-channel";
import type { CookieJar } from "../common/cookie-jar.port.js";

export const WINDOW_PARTITION = "cauce-window";

export interface PlaceRefreshCookieDependencies {
  cookies: CookieJar;
}

export interface RefreshCookieInput {
  appOrigin: string;
  refreshToken: string;
}

export const placeRefreshCookie = (
  { cookies }: PlaceRefreshCookieDependencies,
  { appOrigin, refreshToken }: RefreshCookieInput,
): Promise<void> =>
  cookies.set({
    url: `${appOrigin}${REFRESH_COOKIE.path}`,
    name: REFRESH_COOKIE.name,
    value: refreshToken,
    path: REFRESH_COOKIE.path,
    httpOnly: true,
    sameSite: "strict",
  });
