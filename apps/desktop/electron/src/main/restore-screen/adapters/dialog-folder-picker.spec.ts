import type { BrowserWindow } from "electron";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { dialogFolderPicker } from "./dialog-folder-picker.js";

const { showOpenDialog } = vi.hoisted(() => ({ showOpenDialog: vi.fn() }));

vi.mock("electron", () => ({ dialog: { showOpenDialog } }));

describe("dialogFolderPicker", () => {
  const restoreWindow = {} as BrowserWindow;

  beforeEach(() => {
    showOpenDialog.mockReset();
  });

  it("should give the folder chosen in a dialog over the restore window", async () => {
    const chosenFolder = "/home/learner/Dropbox/Cauce";
    showOpenDialog.mockResolvedValue({
      canceled: false,
      filePaths: [chosenFolder],
    });

    const folder = await dialogFolderPicker(() => restoreWindow).pick();

    expect(folder).toBe(chosenFolder);
    expect(showOpenDialog).toHaveBeenCalledWith(
      restoreWindow,
      expect.objectContaining({ properties: ["openDirectory"] }),
    );
  });

  it("should give no folder when the dialog is cancelled", async () => {
    showOpenDialog.mockResolvedValue({ canceled: true, filePaths: [] });

    expect(await dialogFolderPicker(() => restoreWindow).pick()).toBeNull();
  });

  it("should open the dialog on its own while the restore window isn't open", async () => {
    const chosenFolder = "D:\\Backups\\Cauce";
    showOpenDialog.mockResolvedValue({
      canceled: false,
      filePaths: [chosenFolder],
    });

    const folder = await dialogFolderPicker(() => undefined).pick();

    expect(folder).toBe(chosenFolder);
    expect(showOpenDialog).toHaveBeenCalledWith(
      expect.objectContaining({ properties: ["openDirectory"] }),
    );
  });
});
