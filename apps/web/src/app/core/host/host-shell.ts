import type {
  HostBridge,
  HostFacts,
  LaunchState,
  LocalProfileName,
  ProfileCreation,
} from 'desktop-channel';

export abstract class HostShell implements HostBridge {
  abstract getHostFacts(): Promise<HostFacts>;
  abstract getLaunchState(): Promise<LaunchState>;
  abstract createProfile(profile: LocalProfileName): Promise<ProfileCreation>;
}
