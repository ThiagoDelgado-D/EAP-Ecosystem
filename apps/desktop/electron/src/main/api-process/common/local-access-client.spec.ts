import { randomBytes, randomUUID } from "node:crypto";
import { EventEmitter } from "node:events";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ApiMessage, ShellMessage } from "desktop-channel";
import { LocalAccessTimeoutError } from "./api-process.errors.js";
import type { LocalAccessClient } from "./api-process.types.js";
import { localAccessClient } from "./local-access-client.js";
import { FakeTimer } from "./testing/fake-timer.js";

class FakeApiChannel extends EventEmitter {
  readonly received: ShellMessage[] = [];
  private readonly replies: ApiMessage[][] = [];

  willReply(...messages: ApiMessage[]): void {
    this.replies.push(messages);
  }

  postMessage(message: ShellMessage): void {
    this.received.push(message);
    const reply = this.replies.shift() ?? [];
    reply.forEach((replyMessage) => this.emit("message", replyMessage));
  }
}

const SHORT_WAIT_MS = 5;

const refreshToken = () => randomBytes(32).toString("hex");

describe("localAccessClient", () => {
  let api: FakeApiChannel;
  let timer: FakeTimer;
  let client: LocalAccessClient;

  beforeEach(() => {
    api = new FakeApiChannel();
    timer = new FakeTimer();
    client = localAccessClient({ api, timer }, SHORT_WAIT_MS);
  });

  const letTheWaitRunOut = async () => {
    await vi.waitFor(() => expect(timer.pending()).toBe(1));
    timer.advance(SHORT_WAIT_MS);
  };

  it("should ask the API for a session and resolve with its refresh token", async () => {
    const issuedToken = refreshToken();
    const localProfileId = randomUUID();
    api.willReply({
      type: "session",
      refreshToken: issuedToken,
      profileId: localProfileId,
    });

    const answer = await client.requestSession();

    expect(api.received).toEqual([{ type: "session-request" }]);
    expect(answer).toEqual({
      type: "session",
      refreshToken: issuedToken,
      profileId: localProfileId,
    });
  });

  it("should pass the profile's name to the API when creating it", async () => {
    const profile = { firstName: "Iñaki", lastName: "Müller" };
    api.willReply({ type: "profile-refused", reason: "profile-exists" });

    const answer = await client.createProfile(profile);

    expect(api.received).toEqual([{ type: "create-profile", profile }]);
    expect(answer).toEqual({
      type: "profile-refused",
      reason: "profile-exists",
    });
  });

  it("should ignore messages that don't answer about the local profile", async () => {
    api.willReply({ type: "secrets-request" }, { type: "no-profile" });

    const answer = await client.requestSession();

    expect(answer).toEqual({ type: "no-profile" });
  });

  it("should send the next request only once the previous one was answered", async () => {
    const firstLaunchName = { firstName: "Ana Sofía" };
    const createdToken = refreshToken();
    const createdProfileId = randomUUID();
    api.willReply({
      type: "session",
      refreshToken: createdToken,
      profileId: createdProfileId,
    });
    api.willReply({ type: "no-profile" });

    const [created, requested] = await Promise.all([
      client.createProfile(firstLaunchName),
      client.requestSession(),
    ]);

    expect(api.received).toEqual([
      { type: "create-profile", profile: firstLaunchName },
      { type: "session-request" },
    ]);
    expect(created).toEqual({
      type: "session",
      refreshToken: createdToken,
      profileId: createdProfileId,
    });
    expect(requested).toEqual({ type: "no-profile" });
  });

  it("should give up when the API doesn't answer in time and stop listening", async () => {
    const answer = client.requestSession();
    await letTheWaitRunOut();

    await expect(answer).rejects.toBeInstanceOf(LocalAccessTimeoutError);
    expect(api.listenerCount("message")).toBe(0);
  });

  it("should still serve the next request after one timed out", async () => {
    const timedOut = client.requestSession().catch(() => undefined);
    await letTheWaitRunOut();
    await timedOut;
    api.willReply({ type: "no-profile" });

    const answer = await client.requestSession();

    expect(answer).toEqual({ type: "no-profile" });
  });
});
