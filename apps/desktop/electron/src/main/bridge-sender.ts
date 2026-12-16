export interface SenderFrame {
  readonly parent: unknown;
  readonly url: string;
}

const originOf = (url: string): string | undefined => {
  try {
    return new URL(url).origin;
  } catch {
    return undefined;
  }
};

export const isFromAppWindow = (
  senderFrame: SenderFrame | null,
  appOrigin: string,
): boolean =>
  senderFrame !== null &&
  senderFrame.parent === null &&
  originOf(senderFrame.url) === appOrigin;
