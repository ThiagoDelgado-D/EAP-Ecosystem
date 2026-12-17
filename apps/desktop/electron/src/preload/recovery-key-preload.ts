import { contextBridge, ipcRenderer } from "electron";
import { RECOVERY_KEY_SCREEN_NAME } from "../screens/recovery-key/contract.js";
import { recoveryKeyScreen } from "./recovery-key-screen.js";

contextBridge.exposeInMainWorld(
  RECOVERY_KEY_SCREEN_NAME,
  recoveryKeyScreen((channel, ...args) => ipcRenderer.invoke(channel, ...args)),
);
