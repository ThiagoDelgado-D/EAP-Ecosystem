import { BrowserHostShell } from './browser-host-shell';
import type { HostShell } from './host-shell';
import { NOTHING_SUPPORTED } from './host.fixtures';

describe('BrowserHostShell', () => {
  test('should support nothing', async () => {
    const host = new BrowserHostShell();

    await expect(host.getHostFacts()).resolves.toEqual(NOTHING_SUPPORTED);
  });

  test('should know no installed version of the app', async () => {
    const host: HostShell = new BrowserHostShell();

    const facts = await host.getHostFacts();

    expect(facts.appVersion).toBeNull();
  });

  test('should know nothing about the system it runs on', async () => {
    const host: HostShell = new BrowserHostShell();

    const facts = await host.getHostFacts();

    expect(facts.system).toBeNull();
  });

  test('should have nothing to do before the app starts', async () => {
    const host = new BrowserHostShell();

    await expect(host.getLaunchState()).resolves.toEqual({ step: 'ready' });
  });

  test('should not create a profile', async () => {
    const host: HostShell = new BrowserHostShell();

    const creation = await host.createProfile({ firstName: 'Lucía' });

    expect(creation).toEqual({ created: false, reason: 'unavailable' });
  });

  test('should have no recovery key', async () => {
    const host = new BrowserHostShell();

    await expect(host.getRecoveryKeyStatus()).resolves.toBe('none');
  });

  test('should show no recovery key', async () => {
    const host = new BrowserHostShell();

    await expect(host.showRecoveryKey()).resolves.toBe('closed');
  });

  test.each(['testRecoveryKey', 'replaceRecoveryKey'] as const)(
    'should %s nowhere',
    async (operation) => {
      const host = new BrowserHostShell();

      await expect(host[operation]()).resolves.toBe('closed');
    },
  );

  test('should have no second backup folder to choose', async () => {
    const host = new BrowserHostShell();

    await expect(host.chooseSecondBackupFolder()).resolves.toEqual({
      chosen: false,
      reason: 'unavailable',
    });
  });

  test('should answer that a browser has no updates in place', async () => {
    const host: HostShell = new BrowserHostShell();

    await expect(host.getUpdateStatus()).resolves.toEqual({ state: 'unsupported' });
    await expect(host.checkForUpdates()).resolves.toEqual({ state: 'unsupported' });
    await expect(host.setUpdateChecks(true)).resolves.toEqual({ state: 'unsupported' });
    await expect(host.restartToUpdate()).resolves.toBe('nothing-to-install');
    expect(() => host.onUpdateStatus(vi.fn())()).not.toThrow();
  });
});
