import { InvalidDataError, mockCryptoService, mockCurrentUser, type CurrentUser, type UUID } from "domain-lib";
import { SegmentTargetKind } from "@pomodoro/domain";
import { beforeEach, describe, expect, test } from "vitest";
import { mockSessionRepository, seedSegment, seedSession } from "../../mocks/index.js";
import { getPathMomentum } from "./get-path-momentum.js";

describe("getPathMomentum", () => {
  let cryptoService: ReturnType<typeof mockCryptoService>;
  let sessionRepository: ReturnType<typeof mockSessionRepository>;
  let currentUser: CurrentUser;

  beforeEach(async () => {
    cryptoService = mockCryptoService();
    sessionRepository = mockSessionRepository();
    currentUser = await mockCurrentUser(cryptoService);
  });

  const deps = () => ({ sessionRepository, currentUser });

  const addSession = (daysAgo: number) =>
    seedSession(sessionRepository, {
      userId: currentUser.id,
      startedAt: new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000),
      completedAt: new Date(),
    }).id;

  const addNodeSegment = async (
    sessionId: UUID,
    learningPathId: UUID,
    startSec: number,
    endSec: number | undefined,
  ) => {
    seedSegment(sessionRepository, {
      sessionId,
      startSec,
      endSec,
      targetKind: SegmentTargetKind.NODE,
      learningPathId,
      learningPathNodeId: await cryptoService.generateUUID(),
    });
  };

  test("Should return an empty array when there are no segments in the window", async () => {
    const result = await getPathMomentum(deps(), {});
    expect(result).toEqual([]);
  });

  test("Should sum seconds per path across multiple sessions", async () => {
    const sharedPathId = await cryptoService.generateUUID();
    const yesterdaySessionId = addSession(1);
    const twoDaysAgoSessionId = addSession(2);

    await addNodeSegment(yesterdaySessionId, sharedPathId, 0, 1500);
    await addNodeSegment(twoDaysAgoSessionId, sharedPathId, 0, 900);

    const result = await getPathMomentum(deps(), {});
    expect(result).toEqual([{ learningPathId: sharedPathId, totalSeconds: 2400 }]);
  });

  test("Should ignore free segments", async () => {
    const sessionId = addSession(1);

    seedSegment(sessionRepository, {
      sessionId,
      startSec: 0,
      endSec: 1500,
      targetKind: SegmentTargetKind.FREE,
    });

    const result = await getPathMomentum(deps(), {});
    expect(result).toEqual([]);
  });

  test("Should ignore a segment that is still open", async () => {
    const openSegmentPathId = await cryptoService.generateUUID();
    const sessionId = addSession(1);
    await addNodeSegment(sessionId, openSegmentPathId, 0, undefined);

    const result = await getPathMomentum(deps(), {});
    expect(result).toEqual([]);
  });

  test("Should exclude sessions started before the window", async () => {
    const outOfWindowPathId = await cryptoService.generateUUID();
    const outOfWindowSessionId = addSession(30);
    await addNodeSegment(outOfWindowSessionId, outOfWindowPathId, 0, 1500);

    const result = await getPathMomentum(deps(), { days: 7 });

    expect(result).toEqual([]);
  });

  test("Should sort paths by total seconds descending", async () => {
    const busyPathId = await cryptoService.generateUUID();
    const quietPathId = await cryptoService.generateUUID();
    const sessionId = addSession(1);

    await addNodeSegment(sessionId, quietPathId, 0, 300);
    await addNodeSegment(sessionId, busyPathId, 300, 2100);

    const result = await getPathMomentum(deps(), {});

    expect(result).toEqual([
      { learningPathId: busyPathId, totalSeconds: 1800 },
      { learningPathId: quietPathId, totalSeconds: 300 },
    ]);
  });

  test("Should return InvalidDataError when days is not positive", async () => {
    const result = await getPathMomentum(deps(), { days: -1 });
    expect(result).toBeInstanceOf(InvalidDataError);
  });
});
