import type {
  ApiMessage,
  LocalAccessAnswer,
  LocalProfileName,
  ShellMessage,
} from "desktop-channel";

export interface ApiChannel {
  postMessage(message: ShellMessage): void;
  on(event: "message", listener: (message: ApiMessage) => void): unknown;
  off(event: "message", listener: (message: ApiMessage) => void): unknown;
}

export interface LocalAccessClient {
  requestSession(): Promise<LocalAccessAnswer>;
  createProfile(profile: LocalProfileName): Promise<LocalAccessAnswer>;
}

export class LocalAccessTimeoutError extends Error {
  constructor(timeoutMs: number) {
    super(
      `Cauce's API didn't answer about the local profile within ${timeoutMs / 1000} seconds.`,
    );
    this.name = "LocalAccessTimeoutError";
  }
}

export const LOCAL_ACCESS_TIMEOUT_MS = 10_000;

const LOCAL_ACCESS_ANSWERS: ReadonlySet<ApiMessage["type"]> = new Set([
  "session",
  "no-profile",
  "profile-refused",
  "local-access-failed",
]);

const isLocalAccessAnswer = (
  message: ApiMessage,
): message is LocalAccessAnswer => LOCAL_ACCESS_ANSWERS.has(message.type);

const waitForAnswer = (
  api: ApiChannel,
  timeoutMs: number,
): Promise<LocalAccessAnswer> =>
  new Promise((resolve, reject) => {
    const onMessage = (message: ApiMessage): void => {
      if (!isLocalAccessAnswer(message)) return;
      stopWaiting();
      resolve(message);
    };
    const timeout = setTimeout(() => {
      stopWaiting();
      reject(new LocalAccessTimeoutError(timeoutMs));
    }, timeoutMs);
    const stopWaiting = (): void => {
      clearTimeout(timeout);
      api.off("message", onMessage);
    };

    api.on("message", onMessage);
  });

const ask = (
  api: ApiChannel,
  request: ShellMessage,
  timeoutMs: number,
): Promise<LocalAccessAnswer> => {
  const answer = waitForAnswer(api, timeoutMs);
  api.postMessage(request);
  return answer;
};

export const localAccessClient = (
  api: ApiChannel,
  timeoutMs = LOCAL_ACCESS_TIMEOUT_MS,
): LocalAccessClient => {
  let previousRequest: Promise<unknown> = Promise.resolve();
  const oneAtATime = (request: ShellMessage): Promise<LocalAccessAnswer> => {
    const asking = previousRequest.then(() => ask(api, request, timeoutMs));
    previousRequest = asking.catch(() => undefined);
    return asking;
  };

  return {
    requestSession: () => oneAtATime({ type: "session-request" }),
    createProfile: (profile) => oneAtATime({ type: "create-profile", profile }),
  };
};
