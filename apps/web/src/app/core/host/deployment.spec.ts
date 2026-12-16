import { deploymentOf } from './deployment';
import { describeDeployment, forgetDeployment } from './host.fixtures';

describe('deploymentOf', () => {
  afterEach(() => forgetDeployment());

  test('should read a desktop deployment from the page', () => {
    describeDeployment('desktop');

    expect(deploymentOf(document)).toBe('desktop');
  });

  test('should read a server deployment from the page', () => {
    describeDeployment('server');

    expect(deploymentOf(document)).toBe('server');
  });

  test('should take a page that names no deployment as a server', () => {
    expect(deploymentOf(document)).toBe('server');
  });

  test('should take a deployment it does not know as a server', () => {
    describeDeployment('kiosk');

    expect(deploymentOf(document)).toBe('server');
  });
});
