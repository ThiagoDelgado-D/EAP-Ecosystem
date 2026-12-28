import { beforeEach, describe, expect, it, vi, type Mock } from "vitest";
import type { RecoveryKey, RecoveryKeyState } from "../recovery-key/index.js";
import {
  RecoveryKeyCantWaitError,
  recoveryKeyHost,
  RecoveryKeyNotShownError,
  type RecoveryKeyHost,
} from "./recovery-key-host.js";
import type { RecoveryKeyWindow } from "./common/recovery-key-window.port.js";
import { FakeRandomPosition } from "./common/testing/fake-random-position.js";
import { FakeRecoveryKeys } from "./common/testing/fake-recovery-keys.js";

class FakeRecoveryKeyWindow implements RecoveryKeyWindow {
  focused = 0;
  closed = false;
  private readonly closedListeners: (() => void)[] = [];

  focus(): void {
    this.focused++;
  }

  close(): void {
    if (this.closed) return;
    this.closed = true;
    this.closedListeners.forEach((listener) => listener());
  }

  onClosed(listener: () => void): void {
    this.closedListeners.push(listener);
  }
}

const LOCAL_PROFILE_ID = "local-profile";

const typedBack = (recoveryKey: RecoveryKey, positions: number[]): string[] =>
  positions.map((position) => recoveryKey.words.split(" ")[position - 1]);

describe("recoveryKeyHost", () => {
  let recoveryKey: RecoveryKey;
  let prepared: RecoveryKeyState;
  let windows: FakeRecoveryKeyWindow[];
  let confirm: Mock<() => void>;
  let workingKey: RecoveryKey;
  let replace: Mock<(recoveryKey: RecoveryKey, profileId: string) => void>;
  let announceNewRecoveryKey: Mock<() => void>;
  let keys: FakeRecoveryKeys;
  let host: RecoveryKeyHost;

  beforeEach(() => {
    keys = new FakeRecoveryKeys();
    recoveryKey = keys.generate();
    prepared = { status: "pending", recoveryKey };
    windows = [];
    confirm = vi.fn<() => void>();
    workingKey = recoveryKey;
    replace = vi.fn<(recoveryKey: RecoveryKey, profileId: string) => void>();
    announceNewRecoveryKey = vi.fn<() => void>();
    host = recoveryKeyHost({
      prepare: () => Promise.resolve(prepared),
      confirm,
      opens: (typed, profileId) =>
        profileId === LOCAL_PROFILE_ID && typed.words === workingKey.words,
      replace,
      announceNewRecoveryKey,
      openWindow: () => {
        const window = new FakeRecoveryKeyWindow();
        windows.push(window);
        return window;
      },
      randomPosition: new FakeRandomPosition([4, 11, 4, 7]),
      generateRecoveryKey: () => keys.generate(),
      readRecoveryKey: (typed) => keys.read(typed),
    });
  });

  it("should have no recovery key before a profile exists", () => {
    expect(host.status()).toBe("none");
  });

  it("should tell the prepared recovery key's status", async () => {
    await host.prepare("profile");

    expect(host.status()).toBe("pending");
  });

  it("should show the recovery key's own words in a window", async () => {
    await host.prepare("profile");

    void host.show();
    const challenge = await host.screen.getChallenge();

    expect(windows).toHaveLength(1);
    expect(challenge.words.join(" ")).toBe(recoveryKey.words);
  });

  it("should confirm the right words, announce the key once confirmed, close the window and stop asking", async () => {
    await host.prepare("profile");
    const outcome = host.show();
    const { positions } = await host.screen.getChallenge();

    const check = await host.screen.confirm(typedBack(recoveryKey, positions));

    expect(check).toEqual({ confirmed: true });
    expect(await outcome).toBe("confirmed");
    expect(confirm).toHaveBeenCalledOnce();
    expect(announceNewRecoveryKey).toHaveBeenCalledOnce();
    expect(confirm.mock.invocationCallOrder[0]).toBeLessThan(
      announceNewRecoveryKey.mock.invocationCallOrder[0],
    );
    expect(windows[0].closed).toBe(true);
    expect(host.status()).toBe("confirmed");
  });

  it("should keep the window open and the key pending after wrong words", async () => {
    await host.prepare("profile");
    void host.show();
    const { positions } = await host.screen.getChallenge();

    const check = await host.screen.confirm(["wrong", "words", "typed"]);

    expect(check).toEqual({ confirmed: false, wrongPositions: positions });
    expect(confirm).not.toHaveBeenCalled();
    expect(announceNewRecoveryKey).not.toHaveBeenCalled();
    expect(windows[0].closed).toBe(false);
    expect(host.status()).toBe("pending");
  });

  it("should end as later when the learner leaves it for later", async () => {
    await host.prepare("profile");
    const outcome = host.show();

    await host.screen.later();

    expect(await outcome).toBe("later");
    expect(announceNewRecoveryKey).not.toHaveBeenCalled();
    expect(windows[0].closed).toBe(true);
    expect(host.status()).toBe("pending");
  });

  it("should end as closed when cancelled, keeping the key pending", async () => {
    await host.prepare("profile");
    const outcome = host.show();

    await host.screen.cancel();

    expect(await outcome).toBe("closed");
    expect(announceNewRecoveryKey).not.toHaveBeenCalled();
    expect(windows[0].closed).toBe(true);
    expect(host.status()).toBe("pending");
  });

  it("should end as closed when the window is closed, and show the same words again", async () => {
    await host.prepare("profile");
    const firstShowing = host.show();
    windows[0].close();

    expect(await firstShowing).toBe("closed");
    expect(announceNewRecoveryKey).not.toHaveBeenCalled();
    void host.show();
    const challenge = await host.screen.getChallenge();
    expect(windows).toHaveLength(2);
    expect(challenge.words.join(" ")).toBe(recoveryKey.words);
  });

  it("should bring the open window forward instead of opening a second one", async () => {
    await host.prepare("profile");
    const firstShowing = host.show();

    const secondShowing = host.show();

    expect(windows).toHaveLength(1);
    expect(windows[0].focused).toBe(1);
    await host.screen.later();
    expect(await secondShowing).toBe(await firstShowing);
  });

  it("should not open a window once the key is confirmed", async () => {
    prepared = { status: "confirmed" };
    await host.prepare("profile");

    expect(await host.show()).toBe("confirmed");
    expect(windows).toHaveLength(0);
  });

  it("should refuse the screen's operations while nothing is shown", async () => {
    await host.prepare("profile");

    await expect(host.screen.getChallenge()).rejects.toThrow(
      new RecoveryKeyNotShownError(),
    );
    await expect(host.screen.confirm(["any"])).rejects.toThrow(
      new RecoveryKeyNotShownError(),
    );
    await expect(host.screen.later()).rejects.toThrow(
      new RecoveryKeyNotShownError(),
    );
  });

  describe("testing the recovery key", () => {
    beforeEach(async () => {
      prepared = { status: "confirmed" };
      await host.prepare(LOCAL_PROFILE_ID);
    });

    it("should ask for all 12 words in a window", async () => {
      void host.test();

      expect(await host.screen.getChallenge()).toEqual(
        expect.objectContaining({ mode: "test", words: [] }),
      );
      expect(windows).toHaveLength(1);
    });

    it("should pass the words that open the database key, typed in capitals", async () => {
      const outcome = host.test();

      const check = await host.screen.confirm(
        recoveryKey.words.toUpperCase().split(" "),
      );

      expect(check).toEqual({ confirmed: true });
      expect(await outcome).toBe("confirmed");
      expect(announceNewRecoveryKey).not.toHaveBeenCalled();
      expect(windows[0].closed).toBe(true);
    });

    it("should refuse another key's words without naming a word", async () => {
      void host.test();

      const check = await host.screen.confirm(keys.generate().words.split(" "));

      expect(check).toEqual({ confirmed: false, wrongPositions: [] });
      expect(windows[0].closed).toBe(false);
    });

    it("should refuse words that don't read as a recovery key", async () => {
      void host.test();
      const [, ...rest] = recoveryKey.words.split(" ");

      const check = await host.screen.confirm(["zoo", ...rest]);

      expect(check).toEqual({ confirmed: false, wrongPositions: [] });
    });

    it("should refuse fewer than 12 words", async () => {
      void host.test();

      const check = await host.screen.confirm(
        recoveryKey.words.split(" ").slice(0, 11),
      );

      expect(check).toEqual({ confirmed: false, wrongPositions: [] });
    });

    it("should end as closed when cancelled, and not offer later", async () => {
      const outcome = host.test();

      await expect(host.screen.later()).rejects.toThrow(
        new RecoveryKeyCantWaitError(),
      );
      await host.screen.cancel();

      expect(await outcome).toBe("closed");
      expect(host.status()).toBe("confirmed");
    });
  });

  describe("replacing the recovery key", () => {
    beforeEach(async () => {
      prepared = { status: "confirmed" };
      await host.prepare(LOCAL_PROFILE_ID);
    });

    it("should show new words, not the current ones", async () => {
      void host.replace();

      const challenge = await host.screen.getChallenge();

      expect(challenge.mode).toBe("replace");
      expect(challenge.words).toHaveLength(12);
      expect(challenge.words.join(" ")).not.toBe(recoveryKey.words);
    });

    it("should write and then announce the new key only once three of its words are typed back", async () => {
      const outcome = host.replace();
      const { words, positions } = await host.screen.getChallenge();

      await host.screen.confirm(
        positions.map((position) => words[position - 1]),
      );

      expect(await outcome).toBe("confirmed");
      expect(replace).toHaveBeenCalledOnce();
      const [newKey, profileId] = replace.mock.calls[0];
      expect(newKey.words).toBe(words.join(" "));
      expect(profileId).toBe(LOCAL_PROFILE_ID);
      expect(announceNewRecoveryKey).toHaveBeenCalledOnce();
      expect(replace.mock.invocationCallOrder[0]).toBeLessThan(
        announceNewRecoveryKey.mock.invocationCallOrder[0],
      );
      expect(windows[0].closed).toBe(true);
    });

    it("should keep the current key after wrong words", async () => {
      void host.replace();

      await host.screen.confirm(["wrong", "words", "typed"]);

      expect(replace).not.toHaveBeenCalled();
      expect(announceNewRecoveryKey).not.toHaveBeenCalled();
    });

    it("should keep the current key when cancelled", async () => {
      const outcome = host.replace();

      await host.screen.cancel();

      expect(await outcome).toBe("closed");
      expect(replace).not.toHaveBeenCalled();
      expect(announceNewRecoveryKey).not.toHaveBeenCalled();
    });

    it("should keep the current key when the window is closed", async () => {
      const outcome = host.replace();

      windows[0].close();

      expect(await outcome).toBe("closed");
      expect(replace).not.toHaveBeenCalled();
      expect(announceNewRecoveryKey).not.toHaveBeenCalled();
    });

    it("should offer a different new key each time", async () => {
      void host.replace();
      const first = (await host.screen.getChallenge()).words.join(" ");
      await host.screen.cancel();

      void host.replace();
      const second = (await host.screen.getChallenge()).words.join(" ");

      expect(second).not.toBe(first);
    });
  });

  it.each(["test", "replace"] as const)(
    "should not %s before a profile exists",
    async (operation) => {
      expect(await host[operation]()).toBe("closed");
      expect(windows).toHaveLength(0);
    },
  );
});
