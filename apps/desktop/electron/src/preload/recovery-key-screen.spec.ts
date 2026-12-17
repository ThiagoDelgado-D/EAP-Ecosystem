import { describe, expect, it, vi } from "vitest";
import { RECOVERY_KEY_SCREEN_OPERATIONS } from "../screens/recovery-key/contract.js";
import { recoveryKeyScreen } from "./recovery-key-screen.js";

describe("recoveryKeyScreen", () => {
  it("should expose exactly the screen's operations", () => {
    expect(Object.keys(recoveryKeyScreen(vi.fn())).sort()).toEqual(
      Object.keys(RECOVERY_KEY_SCREEN_OPERATIONS).sort(),
    );
  });

  it("should ask for the challenge on its own channel", async () => {
    const invoke = vi.fn().mockResolvedValue({ words: [], positions: [] });

    await recoveryKeyScreen(invoke).getChallenge();

    expect(invoke).toHaveBeenCalledWith(
      RECOVERY_KEY_SCREEN_OPERATIONS.getChallenge,
    );
  });

  it("should send the typed words as text", async () => {
    const invoke = vi.fn().mockResolvedValue({ confirmed: true });
    const typedWithANumber = ["canal", 7, "glance"] as unknown as string[];

    await recoveryKeyScreen(invoke).confirm(typedWithANumber);

    expect(invoke).toHaveBeenCalledWith(
      RECOVERY_KEY_SCREEN_OPERATIONS.confirm,
      ["canal", "7", "glance"],
    );
  });

  it("should leave it for later on its own channel", async () => {
    const invoke = vi.fn().mockResolvedValue(undefined);

    await recoveryKeyScreen(invoke).later();

    expect(invoke).toHaveBeenCalledWith(RECOVERY_KEY_SCREEN_OPERATIONS.later);
  });

  it("should cancel on its own channel", async () => {
    const invoke = vi.fn().mockResolvedValue(undefined);

    await recoveryKeyScreen(invoke).cancel();

    expect(invoke).toHaveBeenCalledWith(RECOVERY_KEY_SCREEN_OPERATIONS.cancel);
  });
});
