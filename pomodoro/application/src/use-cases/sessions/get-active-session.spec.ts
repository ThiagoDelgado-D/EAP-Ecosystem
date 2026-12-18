import { mockCryptoService, mockCurrentUser, type CurrentUser } from "domain-lib";
import { SegmentTargetKind } from "@pomodoro/domain";
import { beforeEach, describe, expect, test } from "vitest";
import {
  mockNotificationPort,
  mockSessionRepository,
  seedSegment,
  seedSession,
} from "../../mocks/index.js";
import { getActiveSession } from "./get-active-session.js";

describe("getActiveSession", () => {
  let cryptoService: ReturnType<typeof mockCryptoService>;
  let sessionRepository: ReturnType<typeof mockSessionRepository>;
  let notificationPort: ReturnType<typeof mockNotificationPort>;
  let currentUser: CurrentUser;

  beforeEach(async () => {
    cryptoService = mockCryptoService();
    sessionRepository = mockSessionRepository();
    notificationPort = mockNotificationPort();
    currentUser = await mockCurrentUser(cryptoService);
  });

  const deps = () => ({ sessionRepository, notificationPort, currentUser });

  test("should return null when the user has no active session", async () => {
    const result = await getActiveSession(deps());
    expect(result).toBeNull();
  });

  test("should return null when the user's most recent session is already completed", async () => {
    seedSession(sessionRepository, {
      userId: currentUser.id,
      startedAt: new Date(Date.now() - 3600 * 1000),
      completedAt: new Date(),
    });

    const result = await getActiveSession(deps());

    expect(result).toBeNull();
  });

  test("should return the active session with its segments", async () => {
    const learningPathId = await cryptoService.generateUUID();
    const learningPathNodeId = await cryptoService.generateUUID();
    const session = seedSession(sessionRepository, {
      userId: currentUser.id,
      startedAt: new Date(),
      intent: "Finish the current chapter",
      plannedMin: 25,
    });
    seedSegment(sessionRepository, {
      sessionId: session.id,
      startSec: 0,
      endSec: 300,
      targetKind: SegmentTargetKind.FREE,
    });
    seedSegment(sessionRepository, {
      sessionId: session.id,
      startSec: 300,
      targetKind: SegmentTargetKind.NODE,
      learningPathId,
      learningPathNodeId,
    });

    const result = await getActiveSession(deps());

    expect(result).toEqual({ session, segments: sessionRepository.segments });
  });

  test("should not return another user's active session", async () => {
    const otherUserId = await cryptoService.generateUUID();
    seedSession(sessionRepository, { userId: otherUserId, startedAt: new Date() });

    const result = await getActiveSession(deps());

    expect(result).toBeNull();
  });

  test("should auto-close a session left open past plannedMin, capped exactly at the boundary", async () => {
    const plannedMin = 25;
    const startedAt = new Date(Date.now() - (plannedMin * 60 + 3600) * 1000);
    const { id: sessionId } = seedSession(sessionRepository, {
      userId: currentUser.id,
      startedAt,
      plannedMin,
    });
    seedSegment(sessionRepository, {
      sessionId,
      startSec: 0,
      targetKind: SegmentTargetKind.FREE,
    });

    const result = await getActiveSession(deps());

    const boundaryAt = new Date(startedAt.getTime() + plannedMin * 60 * 1000);
    expect(result).toEqual({
      autoClosed: true,
      session: {
        id: sessionId,
        userId: currentUser.id,
        startedAt,
        plannedMin,
        completedAt: boundaryAt,
        autoCompleted: true,
      },
      segments: [
        {
          id: sessionRepository.segments[0]!.id,
          sessionId,
          startSec: 0,
          endSec: plannedMin * 60,
          targetKind: SegmentTargetKind.FREE,
        },
      ],
    });
    expect(notificationPort.notifications).toHaveLength(1);
  });

  test("should not auto-close a session still within its plannedMin", async () => {
    const plannedMin = 25;
    seedSession(sessionRepository, {
      userId: currentUser.id,
      startedAt: new Date(Date.now() - 60 * 1000),
      plannedMin,
    });

    const result = await getActiveSession(deps());

    expect(result).not.toBeNull();
    expect(result && "autoClosed" in result).toBe(false);
    expect(notificationPort.notifications).toHaveLength(0);
  });
});
