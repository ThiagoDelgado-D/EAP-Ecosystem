import { contextBridge, ipcRenderer } from "electron";
import { RESTORE_SCREEN_NAME } from "../screens/restore/contract/address.js";
import { restoreScreen } from "./restore-screen.js";

contextBridge.exposeInMainWorld(
  RESTORE_SCREEN_NAME,
  restoreScreen((channel, ...args) => ipcRenderer.invoke(channel, ...args)),
);
