export interface SessionCookie {
  url: string;
  name: string;
  value: string;
  path: string;
  httpOnly: boolean;
  sameSite: "strict" | "lax";
}

export interface CookieJar {
  set(cookie: SessionCookie): Promise<void>;
}
