import { Menu } from "electron";

export const removeApplicationMenu = (): void => {
  Menu.setApplicationMenu(null);
};
