import type { UUID } from "domain-lib";
import type { Break, Session } from "@pomodoro/domain";
import {
  generateBreak,
  generateSegment,
  generateSession,
} from "@pomodoro/application";
import {
  BreakEntity,
  PomodoroSessionEntity,
  SegmentEntity,
  TypeOrmBreakRepository,
  TypeOrmSessionRepository,
} from "@pomodoro/infrastructure";
import {
  createTestDatabase,
  testDatabaseEngine,
  type TestDatabase,
} from "../testing/create-test-database.js";
import { insertLearner } from "../testing/insert-learner.js";

type SessionEntities = ConstructorParameters<
  typeof TypeOrmSessionRepository
>[0];
type SegmentEntities = ConstructorParameters<
  typeof TypeOrmSessionRepository
>[1];
type BreakEntities = ConstructorParameters<typeof TypeOrmBreakRepository>[0];

const HOUR_MS = 60 * 60 * 1000;

describe(`pomodoro sessions and breaks on ${testDatabaseEngine}`, () => {
  let testDatabase: TestDatabase;
  let pomodoroSessions: TypeOrmSessionRepository;
  let breaks: TypeOrmBreakRepository;

  beforeAll(async () => {
    testDatabase = await createTestDatabase();
    const db = testDatabase.dataSource;
    pomodoroSessions = new TypeOrmSessionRepository(
      db.getRepository(PomodoroSessionEntity) as unknown as SessionEntities,
      db.getRepository(SegmentEntity) as unknown as SegmentEntities,
    );
    breaks = new TypeOrmBreakRepository(
      db.getRepository(BreakEntity) as unknown as BreakEntities,
    );
  });

  afterAll(async () => {
    await testDatabase.destroy();
  });

  const createLearner = (): Promise<UUID> =>
    insertLearner(testDatabase.dataSource);

  const startSession = (
    learnerId: UUID,
    opts?: Partial<Session>,
  ): Promise<Session> =>
    pomodoroSessions.save(generateSession({ userId: learnerId, ...opts }));

  const startBreak = (learnerId: UUID, opts?: Partial<Break>): Promise<Break> =>
    breaks.save(generateBreak({ userId: learnerId, ...opts }));

  const reportWindow = () => {
    const until = new Date();
    const since = new Date(until.getTime() - 24 * HOUR_MS);
    return { since, until };
  };

  describe("sessions", () => {
    test("should read a session's start back to the millisecond", async () => {
      const learnerId = await createLearner();
      const startedSession = await startSession(learnerId);

      const foundSession = await pomodoroSessions.findById(startedSession.id);

      expect(foundSession?.startedAt).toEqual(startedSession.startedAt);
    });

    test("should return the latest open session as the active one", async () => {
      const learnerId = await createLearner();
      const now = Date.now();
      await startSession(learnerId, { startedAt: new Date(now - 3 * HOUR_MS) });
      const latestOpenSession = await startSession(learnerId, {
        startedAt: new Date(now - HOUR_MS),
      });
      await startSession(learnerId, {
        startedAt: new Date(now),
        completedAt: new Date(now),
      });

      const activeSession =
        await pomodoroSessions.findActiveByUserId(learnerId);

      expect(activeSession?.id).toBe(latestOpenSession.id);
    });

    test("should return the latest completed session as the most recent one", async () => {
      const learnerId = await createLearner();
      const now = Date.now();
      await startSession(learnerId, {
        startedAt: new Date(now - 3 * HOUR_MS),
        completedAt: new Date(now - 2 * HOUR_MS),
      });
      const latestCompletedSession = await startSession(learnerId, {
        startedAt: new Date(now - HOUR_MS),
        completedAt: new Date(now),
      });
      await startSession(learnerId, { startedAt: new Date(now) });

      const mostRecentSession =
        await pomodoroSessions.findMostRecentByUserId(learnerId);

      expect(mostRecentSession?.id).toBe(latestCompletedSession.id);
    });

    test("should include a session started at the window's start and leave out one started at its end", async () => {
      const learnerId = await createLearner();
      const { since, until } = reportWindow();
      await startSession(learnerId, {
        startedAt: new Date(since.getTime() - 1),
      });
      const firstInWindow = await startSession(learnerId, { startedAt: since });
      const lastInWindow = await startSession(learnerId, {
        startedAt: new Date(until.getTime() - 1),
      });
      await startSession(learnerId, { startedAt: until });

      const sessionsInWindow = await pomodoroSessions.findByUserIdBetween(
        learnerId,
        since,
        until,
      );

      expect(sessionsInWindow.map(({ id }) => id).sort()).toEqual(
        [firstInWindow.id, lastInWindow.id].sort(),
      );
    });
  });

  describe("segments", () => {
    test("should find the open segment of a session", async () => {
      const learnerId = await createLearner();
      const session = await startSession(learnerId);
      await pomodoroSessions.saveSegment(
        generateSegment({ sessionId: session.id, startSec: 0, endSec: 600 }),
      );
      const openSegment = await pomodoroSessions.saveSegment(
        generateSegment({ sessionId: session.id, startSec: 600 }),
      );

      const foundSegment = await pomodoroSessions.findOpenSegmentBySessionId(
        session.id,
      );

      expect(foundSegment?.id).toBe(openSegment.id);
    });

    test("should return the segments of the learner's sessions started in the window", async () => {
      const learnerId = await createLearner();
      const otherLearnerId = await createLearner();
      const { since, until } = reportWindow();
      const sessionInWindow = await startSession(learnerId, {
        startedAt: since,
      });
      const sessionBeforeWindow = await startSession(learnerId, {
        startedAt: new Date(since.getTime() - 1),
      });
      const otherLearnerSession = await startSession(otherLearnerId, {
        startedAt: since,
      });
      const segmentInWindow = await pomodoroSessions.saveSegment(
        generateSegment({ sessionId: sessionInWindow.id }),
      );
      await pomodoroSessions.saveSegment(
        generateSegment({ sessionId: sessionBeforeWindow.id }),
      );
      await pomodoroSessions.saveSegment(
        generateSegment({ sessionId: otherLearnerSession.id }),
      );

      const segments = await pomodoroSessions.findSegmentsByUserIdBetween(
        learnerId,
        since,
        until,
      );

      expect(segments.map(({ id }) => id)).toEqual([segmentInWindow.id]);
    });
  });

  describe("breaks", () => {
    test("should return the breaks started in the window, oldest first", async () => {
      const learnerId = await createLearner();
      const { since, until } = reportWindow();
      await startBreak(learnerId, { startedAt: new Date(since.getTime() - 1) });
      const laterBreak = await startBreak(learnerId, {
        startedAt: new Date(until.getTime() - 1),
      });
      const earlierBreak = await startBreak(learnerId, { startedAt: since });
      await startBreak(learnerId, { startedAt: until });

      const breaksInWindow = await breaks.findByUserIdBetween(
        learnerId,
        since,
        until,
      );

      expect(breaksInWindow.map(({ id }) => id)).toEqual([
        earlierBreak.id,
        laterBreak.id,
      ]);
    });

    test("should return the latest unfinished break as the active one", async () => {
      const learnerId = await createLearner();
      const now = Date.now();
      await startBreak(learnerId, {
        startedAt: new Date(now - 2 * HOUR_MS),
        endedAt: new Date(now - HOUR_MS),
      });
      const unfinishedBreak = await startBreak(learnerId, {
        startedAt: new Date(now),
      });

      const activeBreak = await breaks.findActiveByUserId(learnerId);

      expect(activeBreak?.id).toBe(unfinishedBreak.id);
    });
  });
});
