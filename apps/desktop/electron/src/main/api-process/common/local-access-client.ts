import type {
  ApiMessage,
  LocalAccessAnswer,
  ShellMessage,
} from "desktop-channel";
import type { ApiChannel } from "./api-channel.port.js";
import { LocalAccessTimeoutError } from "./api-process.errors.js";
import type { LocalAccessClient } from "./api-process.types.js";
import type { Timer } from "./timer.port.js";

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

export interface LocalAccessDependencies {
  api: ApiChannel;
  timer: Timer;
}

const waitForAnswer = (
  { api, timer }: LocalAccessDependencies,
  timeoutMs: number,
): Promise<LocalAccessAnswer | LocalAccessTimeoutError> =>
  new Promise((resolve) => {
    const onMessage = (message: ApiMessage): void => {
      if (!isLocalAccessAnswer(message)) return;
      stopWaiting();
      resolve(message);
    };
    const cancelDeadline = timer.after(timeoutMs, () => {
      stopWaiting();
      resolve(new LocalAccessTimeoutError(timeoutMs));
    });
    const stopWaiting = (): void => {
      cancelDeadline();
      api.off("message", onMessage);
    };

    api.on("message", onMessage);
  });

const ask = (
  dependencies: LocalAccessDependencies,
  request: ShellMessage,
  timeoutMs: number,
): Promise<LocalAccessAnswer | LocalAccessTimeoutError> => {
  const answer = waitForAnswer(dependencies, timeoutMs);
  dependencies.api.postMessage(request);
  return answer;
};

export const localAccessClient = (
  dependencies: LocalAccessDependencies,
  timeoutMs: number,
): LocalAccessClient => {
  let previousRequest: Promise<unknown> = Promise.resolve();
  const oneAtATime = (
    request: ShellMessage,
  ): Promise<LocalAccessAnswer | LocalAccessTimeoutError> => {
    const asking = previousRequest.then(() =>
      ask(dependencies, request, timeoutMs),
    );
    previousRequest = asking.catch(() => undefined);
    return asking;
  };

  return {
    requestSession: () => oneAtATime({ type: "session-request" }),
    createProfile: (profile) => oneAtATime({ type: "create-profile", profile }),
  };
};
