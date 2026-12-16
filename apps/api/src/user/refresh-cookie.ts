import type { REFRESH_COOKIE as SHARED_REFRESH_COOKIE } from "desktop-channel";

export const REFRESH_COOKIE: typeof SHARED_REFRESH_COOKIE = {
  name: "refreshToken",
  path: "/api/v1/auth",
};
