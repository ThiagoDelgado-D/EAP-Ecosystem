import { mockCryptoService, mockCurrentUser, type CurrentUser } from "domain-lib";
import { SegmentTargetKind } from "@pomodoro/domain";
import { beforeEach, describe, expect, test } from "vitest";
import { mockSessionRepository, seedSegment, seedSession } from "../../mocks/index.js";
import { getLastSessionTarget } from "./get-last-session-target.js";

describe("getLastSessionTarget", () => {
  let cryptoService: ReturnType<typeof mockCryptoService>;
  let sessionRepository: ReturnType<typeof mockSessionRepository>;
  let currentUser: CurrentUser;

  beforeEach(async () => {
    cryptoService = mockCryptoService();
    sessionRepository = mockSessionRepository();
    currentUser = await mockCurrentUser(cryptoService);
  });

  const deps = () => ({ sessionRepository, currentUser });

  const addCompletedSession = (secondsAgo: number) => {
    const { id: sessionId } = seedSession(sessionRepository, {
      userId: currentUser.id,
      startedAt: new Date(Date.now() - secondsAgo * 1000),
      completedAt: new Date(Date.now() - secondsAgo * 1000 + 25 * 60 * 1000),
    });

    return sessionId;
  };

  test("Should return null when the user has no sessions", async () => {
    const result = await getLastSessionTarget(deps());
    expect(result).toBeNull();
  });

  test("Should return null when the most recent session has no node segment", async () => {
    const sessionId = addCompletedSession(3600);

    seedSegment(sessionRepository, {
      sessionId,
      startSec: 0,
      endSec: 1500,
      targetKind: SegmentTargetKind.FREE,
    });

    const result = await getLastSessionTarget(deps());

    expect(result).toBeNull();
  });

  test("Should return the node segment's target from the most recent completed session", async () => {
    const sessionId = addCompletedSession(3600);
    const learningPathId = await cryptoService.generateUUID();
    const learningPathNodeId = await cryptoService.generateUUID();
    const resourceId = await cryptoService.generateUUID();

    seedSegment(sessionRepository, {
      sessionId,
      startSec: 0,
      endSec: 1500,
      targetKind: SegmentTargetKind.NODE,
      learningPathId,
      learningPathNodeId,
      resourceId,
    });

    const result = await getLastSessionTarget(deps());

    expect(result).toEqual({ learningPathId, learningPathNodeId, resourceId });
  });

  test("Should ignore the still-active session even when it is the most recent", async () => {
    seedSession(sessionRepository, {
      userId: currentUser.id,
      startedAt: new Date(),
    });

    const completedSessionId = addCompletedSession(7200);
    const learningPathId = await cryptoService.generateUUID();
    const learningPathNodeId = await cryptoService.generateUUID();

    seedSegment(sessionRepository, {
      sessionId: completedSessionId,
      startSec: 0,
      endSec: 1500,
      targetKind: SegmentTargetKind.NODE,
      learningPathId,
      learningPathNodeId,
    });

    const result = await getLastSessionTarget(deps());

    expect(result).toEqual({
      learningPathId,
      learningPathNodeId,
      resourceId: undefined,
    });
  });
});
