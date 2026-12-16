import {
  HOST_OPERATIONS,
  type HostBridge,
  type HostFacts,
  type LaunchState,
  type ProfileCreation,
} from "desktop-channel";

export type Invoke = (channel: string, ...args: unknown[]) => Promise<unknown>;

export const hostBridge = (invoke: Invoke): HostBridge => ({
  getHostFacts: () =>
    invoke(HOST_OPERATIONS.getHostFacts) as Promise<HostFacts>,
  getLaunchState: () =>
    invoke(HOST_OPERATIONS.getLaunchState) as Promise<LaunchState>,
  createProfile: ({ firstName, lastName }) =>
    invoke(HOST_OPERATIONS.createProfile, {
      firstName,
      lastName,
    }) as Promise<ProfileCreation>,
});
