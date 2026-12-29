import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { systemTimer } from "./system-timer.js";

const STARTUP_WAIT_MS = 1_500;

describe("systemTimer", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("should run the task once its time has passed", () => {
    const task = vi.fn();

    systemTimer.after(STARTUP_WAIT_MS, task);
    vi.advanceTimersByTime(STARTUP_WAIT_MS - 1);
    expect(task).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);

    expect(task).toHaveBeenCalledOnce();
  });

  it("should never run a task that was cancelled", () => {
    const task = vi.fn();

    const cancel = systemTimer.after(STARTUP_WAIT_MS, task);
    cancel();
    vi.advanceTimersByTime(STARTUP_WAIT_MS);

    expect(task).not.toHaveBeenCalled();
  });
});
