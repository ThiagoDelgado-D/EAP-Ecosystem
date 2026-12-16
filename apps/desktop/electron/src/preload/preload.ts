import { contextBridge, ipcRenderer } from "electron";
import { HOST_BRIDGE_NAME } from "desktop-channel";
import { hostBridge } from "./host-bridge.js";

contextBridge.exposeInMainWorld(
  HOST_BRIDGE_NAME,
  hostBridge((channel, ...args) => ipcRenderer.invoke(channel, ...args)),
);
