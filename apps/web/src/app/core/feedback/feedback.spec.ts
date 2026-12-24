import { FEEDBACK_ADDRESS, FEEDBACK_SUBJECT, feedbackDetails, feedbackEmail } from './feedback';

const installedOnWindows = { appVersion: '1.0.3', system: 'Windows 10.0.22631 (x64)' };
const openInABrowser = { appVersion: null, system: null };

const emailParts = (email: string) => {
  const [address, query] = email.replace('mailto:', '').split('?');
  const fields = new URLSearchParams(query);
  return { address, subject: fields.get('subject'), body: fields.get('body') };
};

describe('feedbackDetails', () => {
  test('names the installed version and the system', () => {
    expect(feedbackDetails(installedOnWindows)).toBe(
      'Cauce version: 1.0.3\nSystem: Windows 10.0.22631 (x64)',
    );
  });

  test('says what it does not know', () => {
    expect(feedbackDetails(openInABrowser)).toBe('Cauce version: unknown\nSystem: unknown');
  });
});

describe('feedbackEmail', () => {
  test('writes to the feedback address', () => {
    expect(emailParts(feedbackEmail(installedOnWindows)).address).toBe(FEEDBACK_ADDRESS);
  });

  test('titles the email as feedback', () => {
    expect(emailParts(feedbackEmail(installedOnWindows)).subject).toBe(FEEDBACK_SUBJECT);
  });

  test('ends the email with the details', () => {
    const onLinux = { appVersion: '1.1.0-rc.2', system: 'Linux 6.12.4-arch1-1 (x64)' };

    const { body } = emailParts(feedbackEmail(onLinux));

    expect(body?.endsWith(feedbackDetails(onLinux))).toBe(true);
  });

  test('keeps spaces as spaces in every mail app', () => {
    expect(feedbackEmail(installedOnWindows)).not.toContain('+');
  });
});
