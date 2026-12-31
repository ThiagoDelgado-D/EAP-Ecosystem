import { describe, expect, it, vi } from "vitest";

const electron = vi.hoisted(() => ({ setApplicationMenu: vi.fn() }));

vi.mock("electron", () => ({
  Menu: { setApplicationMenu: electron.setApplicationMenu },
}));

const { removeApplicationMenu } = await import("./application-menu.js");

describe("removeApplicationMenu", () => {
  it("leaves the shell without a menu, so no bar and no developer tools shortcut", () => {
    removeApplicationMenu();

    expect(electron.setApplicationMenu).toHaveBeenCalledExactlyOnceWith(null);
  });
});
