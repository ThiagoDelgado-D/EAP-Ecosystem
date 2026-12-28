import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { waitUntil, type Patience } from "./wait-until.js";

const patience: Patience = { intervalMs: 250, timeoutMs: 30_000 };

describe("waitUntil", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("should answer at once when the condition already holds", async () => {
    const alreadySaved = vi.fn(() => true);

    await expect(waitUntil(alreadySaved, patience)).resolves.toBe(true);
    expect(alreadySaved).toHaveBeenCalledTimes(1);
  });

  it("should keep checking until the condition holds", async () => {
    const savedOnFifthCheck = vi.fn(
      () => savedOnFifthCheck.mock.calls.length >= 5,
    );

    const waiting = waitUntil(savedOnFifthCheck, patience);
    await vi.advanceTimersByTimeAsync(4 * patience.intervalMs);

    await expect(waiting).resolves.toBe(true);
    expect(savedOnFifthCheck).toHaveBeenCalledTimes(5);
  });

  it("should give up once the time runs out", async () => {
    const neverSaved = vi.fn(() => false);

    const waiting = waitUntil(neverSaved, patience);
    await vi.advanceTimersByTimeAsync(patience.timeoutMs);

    await expect(waiting).resolves.toBe(false);
    expect(neverSaved).toHaveBeenCalledTimes(
      patience.timeoutMs / patience.intervalMs + 1,
    );
  });
});
