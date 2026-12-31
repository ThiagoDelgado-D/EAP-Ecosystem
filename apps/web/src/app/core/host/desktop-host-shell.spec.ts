import type { LocalProfileName } from 'desktop-channel';
import { DesktopHostShell } from './desktop-host-shell';
import { EVERYTHING_SUPPORTED, shellBridge } from './host.fixtures';

describe('DesktopHostShell', () => {
  test('should support what the shell says', async () => {
    const host = new DesktopHostShell(shellBridge());

    await expect(host.getHostFacts()).resolves.toEqual(EVERYTHING_SUPPORTED);
  });

  test('should pass on the version the shell has installed', async () => {
    const bridge = shellBridge();
    const installed = { ...EVERYTHING_SUPPORTED, appVersion: '1.3.0' };
    vi.mocked(bridge.getHostFacts).mockResolvedValue(installed);

    const facts = await new DesktopHostShell(bridge).getHostFacts();

    expect(facts.appVersion).toBe('1.3.0');
  });

  test('should pass on the system the shell runs on', async () => {
    const bridge = shellBridge();
    const onLinux = { ...EVERYTHING_SUPPORTED, system: 'Linux 6.8.0-49-generic (x64)' };
    vi.mocked(bridge.getHostFacts).mockResolvedValue(onLinux);

    const facts = await new DesktopHostShell(bridge).getHostFacts();

    expect(facts.system).toBe('Linux 6.8.0-49-generic (x64)');
  });

  test("should start from the shell's launch state", async () => {
    const host = new DesktopHostShell(shellBridge());

    await expect(host.getLaunchState()).resolves.toEqual({ step: 'profile-needed' });
  });

  test("should hand the learner's name to the shell when creating the profile", async () => {
    const bridge = shellBridge();
    const host = new DesktopHostShell(bridge);
    const newcomer: LocalProfileName = { firstName: 'Joaquín', lastName: 'Müller' };

    const creation = await host.createProfile(newcomer);

    expect(creation).toEqual({ created: true });
    expect(bridge.createProfile).toHaveBeenCalledWith(newcomer);
  });

  test("should tell the recovery key's status the shell holds", async () => {
    const host = new DesktopHostShell(shellBridge());

    await expect(host.getRecoveryKeyStatus()).resolves.toBe('pending');
  });

  test('should ask the shell to show the recovery key and pass on how it ended', async () => {
    const bridge = shellBridge();
    const host = new DesktopHostShell(bridge);

    const outcome = await host.showRecoveryKey();

    expect(outcome).toBe('confirmed');
    expect(bridge.showRecoveryKey).toHaveBeenCalledOnce();
  });

  test('should ask the shell to test the recovery key and pass on how it ended', async () => {
    const bridge = shellBridge();

    await expect(new DesktopHostShell(bridge).testRecoveryKey()).resolves.toBe('confirmed');
    expect(bridge.testRecoveryKey).toHaveBeenCalledOnce();
  });

  test('should ask the shell to replace the recovery key and pass on how it ended', async () => {
    const bridge = shellBridge();

    await expect(new DesktopHostShell(bridge).replaceRecoveryKey()).resolves.toBe('closed');
    expect(bridge.replaceRecoveryKey).toHaveBeenCalledOnce();
  });

  test('should ask the shell to choose the second backup folder', async () => {
    const bridge = shellBridge();

    await expect(new DesktopHostShell(bridge).chooseSecondBackupFolder()).resolves.toEqual({
      chosen: true,
    });
    expect(bridge.chooseSecondBackupFolder).toHaveBeenCalledOnce();
  });

  test('should pass update status, checks and the restart to the shell', async () => {
    const bridge = shellBridge();
    const host = new DesktopHostShell(bridge);

    await expect(host.getUpdateStatus()).resolves.toEqual({ state: 'ready', version: '1.0.3' });
    await expect(host.checkForUpdates()).resolves.toEqual({ state: 'up-to-date' });
    await expect(host.setUpdateChecks(false)).resolves.toEqual({ state: 'off' });
    await expect(host.restartToUpdate()).resolves.toBe('restarting');
    expect(bridge.setUpdateChecks).toHaveBeenCalledWith(false);
  });

  test('should pass the window the update status the shell announces', () => {
    const bridge = shellBridge();
    const listener = vi.fn();

    const unsubscribe = new DesktopHostShell(bridge).onUpdateStatus(listener);

    expect(bridge.onUpdateStatus).toHaveBeenCalledWith(listener);
    expect(unsubscribe).toBe(vi.mocked(bridge.onUpdateStatus).mock.results[0]!.value);
  });
});
