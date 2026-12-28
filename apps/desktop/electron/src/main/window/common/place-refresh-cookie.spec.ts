import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import type { SessionCookie } from "./cookie-jar.port.js";
import { placeRefreshCookie } from "./place-refresh-cookie.js";

const appOrigin = `http://127.0.0.1:${49_152 + Math.floor(Math.random() * 16_000)}`;

const recordingJar = () => {
  const placed: SessionCookie[] = [];
  return {
    placed,
    set: (cookie: SessionCookie) => {
      placed.push(cookie);
      return Promise.resolve();
    },
  };
};

describe("placeRefreshCookie", () => {
  it("should place the refresh token where the API reads it", async () => {
    const jar = recordingJar();
    const launchRefreshToken = randomBytes(32).toString("hex");

    await placeRefreshCookie(
      { cookies: jar },
      { appOrigin, refreshToken: launchRefreshToken },
    );

    expect(jar.placed).toEqual([
      expect.objectContaining({
        url: `${appOrigin}/api/v1/auth`,
        name: "refreshToken",
        value: launchRefreshToken,
        path: "/api/v1/auth",
      }),
    ]);
  });

  it("should keep the cookie away from the page's scripts and other sites", async () => {
    const jar = recordingJar();

    await placeRefreshCookie(
      { cookies: jar },
      { appOrigin, refreshToken: randomBytes(32).toString("hex") },
    );

    expect(jar.placed[0]).toMatchObject({ httpOnly: true, sameSite: "strict" });
  });

  it("should end the cookie with the window instead of giving it an expiry", async () => {
    const jar = recordingJar();

    await placeRefreshCookie(
      { cookies: jar },
      { appOrigin, refreshToken: randomBytes(32).toString("hex") },
    );

    expect(jar.placed[0]).not.toHaveProperty("expirationDate");
  });
});
