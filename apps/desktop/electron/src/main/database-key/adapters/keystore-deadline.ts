import { KeystoreTimeoutError } from "../common/database-key.errors.js";

export const KEYSTORE_TIMEOUT_MS = 120_000;

export const withinKeystoreDeadline = <T>(
  work: Promise<T>,
  timeoutMs: number,
): Promise<T | KeystoreTimeoutError> => {
  let timeout: NodeJS.Timeout | undefined;
  const keystoreSilence = new Promise<KeystoreTimeoutError>((resolve) => {
    timeout = setTimeout(() => resolve(new KeystoreTimeoutError()), timeoutMs);
  });

  return Promise.race([work, keystoreSilence]).finally(() =>
    clearTimeout(timeout),
  );
};
