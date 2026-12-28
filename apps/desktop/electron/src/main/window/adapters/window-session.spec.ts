import { randomBytes } from "node:crypto";
import type { CookiesSetDetails } from "electron";
import { describe, expect, it } from "vitest";
import { placeRefreshCookie, WINDOW_PARTITION } from "./window-session.js";

const appOrigin = `http://127.0.0.1:${49_152 + Math.floor(Math.random() * 16_000)}`;

const recordingJar = () => {
  const placed: CookiesSetDetails[] = [];
  return {
    placed,
    set: (details: CookiesSetDetails) => {
      placed.push(details);
      return Promise.resolve();
    },
  };
};

describe("WINDOW_PARTITION", () => {
  it("should keep the window's session in memory", () => {
    expect(WINDOW_PARTITION.startsWith("persist:")).toBe(false);
  });
});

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

    expect(jar.placed[0].expirationDate).toBeUndefined();
  });
});
