export class ApiExitedError extends Error {
  constructor(code: number) {
    super(`Cauce's API stopped before it started, with exit code ${code}.`);
    this.name = "ApiExitedError";
  }
}

export class ApiStartupFailedError extends Error {
  constructor(reason: string) {
    super(`Cauce's API couldn't start: ${reason}`);
    this.name = "ApiStartupFailedError";
  }
}

export class ApiStartTimeoutError extends Error {
  constructor(timeoutMs: number) {
    super(`Cauce's API didn't start within ${timeoutMs / 1000} seconds.`);
    this.name = "ApiStartTimeoutError";
  }
}

export class LocalAccessTimeoutError extends Error {
  constructor(timeoutMs: number) {
    super(
      `Cauce's API didn't answer about the local profile within ${timeoutMs / 1000} seconds.`,
    );
    this.name = "LocalAccessTimeoutError";
  }
}

export type ApiStartError =
  ApiExitedError | ApiStartupFailedError | ApiStartTimeoutError;
