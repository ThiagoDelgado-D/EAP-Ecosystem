import { TestBed } from '@angular/core/testing';
import { BrowserHostShell } from './browser-host-shell';
import { DesktopHostShell } from './desktop-host-shell';
import { HostShell } from './host-shell';
import { describeDeployment, forgetDeployment, shellBridge } from './host.fixtures';
import { provideHostShell } from './provide-host-shell';

function setup() {
  TestBed.configureTestingModule({ providers: [provideHostShell()] });
  return TestBed.inject(HostShell);
}

describe('provideHostShell', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    forgetDeployment();
  });

  test('should use the browser adapter on a server deployment', () => {
    describeDeployment('server');

    expect(setup()).toBeInstanceOf(BrowserHostShell);
  });

  test('should use the browser adapter when the page names no deployment', () => {
    expect(setup()).toBeInstanceOf(BrowserHostShell);
  });

  test('should ignore a bridge on a page served by a server', () => {
    describeDeployment('server');
    vi.stubGlobal('cauceHost', shellBridge());

    expect(setup()).toBeInstanceOf(BrowserHostShell);
  });

  test('should use the browser adapter on the desktop when the bridge is missing', () => {
    describeDeployment('desktop');

    expect(setup()).toBeInstanceOf(BrowserHostShell);
  });

  test("should use the shell's bridge on the desktop", () => {
    describeDeployment('desktop');
    vi.stubGlobal('cauceHost', shellBridge());

    expect(setup()).toBeInstanceOf(DesktopHostShell);
  });
});
