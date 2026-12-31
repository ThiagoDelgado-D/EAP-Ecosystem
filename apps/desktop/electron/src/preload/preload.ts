import { contextBridge, ipcRenderer } from "electron";
import { HOST_BRIDGE_NAME } from "desktop-channel";
import { hostBridge } from "./host-bridge.js";

contextBridge.exposeInMainWorld(
  HOST_BRIDGE_NAME,
  hostBridge(
    (channel, ...args) => ipcRenderer.invoke(channel, ...args),
    (channel, listener) => {
      const relay = (_event: unknown, payload: unknown) => listener(payload);
      ipcRenderer.on(channel, relay);
      return () => {
        ipcRenderer.removeListener(channel, relay);
      };
    },
  ),
);
