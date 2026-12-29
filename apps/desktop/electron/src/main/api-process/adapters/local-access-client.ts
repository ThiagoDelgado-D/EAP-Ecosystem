import type {
  ApiMessage,
  LocalAccessAnswer,
  ShellMessage,
} from "desktop-channel";
import type { ApiChannel } from "../common/api-channel.port.js";
import { LocalAccessTimeoutError } from "../common/api-process.errors.js";
import type { LocalAccessClient } from "../common/api-process.types.js";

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
