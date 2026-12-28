export interface Patience {
  intervalMs: number;
  timeoutMs: number;
}

const pause = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

export const waitUntil = async (
  holds: () => boolean,
  { intervalMs, timeoutMs }: Patience,
): Promise<boolean> => {
  const deadline = Date.now() + timeoutMs;
  while (!holds()) {
    if (Date.now() >= deadline) return false;
    await pause(intervalMs);
  }
  return true;
};
