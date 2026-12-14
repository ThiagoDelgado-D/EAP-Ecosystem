import { faker } from "@faker-js/faker";
import type { UUID } from "domain-lib";
import type { Session } from "@user/domain";
import { SessionEntity, TypeOrmSessionRepository } from "@user/infrastructure";
import {
  createTestDatabase,
  testDatabaseEngine,
  type TestDatabase,
} from "../testing/create-test-database.js";
import { insertLearner } from "../testing/insert-learner.js";

type SessionEntities = ConstructorParameters<
  typeof TypeOrmSessionRepository
>[0];

const DAY_MS = 24 * 60 * 60 * 1000;

describe(`refresh sessions on ${testDatabaseEngine}`, () => {
  let testDatabase: TestDatabase;
  let sessions: TypeOrmSessionRepository;

  beforeAll(async () => {
    testDatabase = await createTestDatabase();
    sessions = new TypeOrmSessionRepository(
      testDatabase.dataSource.getRepository(
        SessionEntity,
      ) as unknown as SessionEntities,
    );
  });

  afterAll(async () => {
    await testDatabase.destroy();
  });

  const generateSession = (
    learnerId: UUID,
    opts?: Partial<Session>,
  ): Session => ({
    id: faker.string.uuid() as UUID,
    userId: learnerId,
    refreshTokenHash: faker.string.hexadecimal({ length: 64, prefix: "" }),
    expiresAt: new Date(Date.now() + DAY_MS),
    createdAt: new Date(),
    ...opts,
  });

  const saveSession = async (
    learnerId: UUID,
    opts?: Partial<Session>,
  ): Promise<Session> => {
    const session = generateSession(learnerId, opts);
    await sessions.save(session);
    return session;
  };

  describe("finding a session by its refresh token hash", () => {
    test("should read the expiry back to the millisecond", async () => {
      const learnerId = await insertLearner(testDatabase.dataSource);
      const savedSession = await saveSession(learnerId);

      const foundSession = await sessions.findByRefreshTokenHash(
        savedSession.refreshTokenHash,
      );

      expect(foundSession?.expiresAt).toEqual(savedSession.expiresAt);
      expect(foundSession?.revokedAt).toBeNull();
    });
  });

  describe("rotating a session", () => {
    test("should revoke the old session and point it at its replacement", async () => {
      const learnerId = await insertLearner(testDatabase.dataSource);
      const oldSession = await saveSession(learnerId);
      const replacement = generateSession(learnerId);

      const rotated = await sessions.rotate(oldSession.id, replacement);

      const oldSessionAfter = await sessions.findById(oldSession.id);
      expect(rotated).toBe(true);
      expect(oldSessionAfter?.revokedAt).toBeInstanceOf(Date);
      expect(oldSessionAfter?.rotatedAt).toEqual(oldSessionAfter?.revokedAt);
      expect(oldSessionAfter?.replacedBySessionId).toBe(replacement.id);
      expect(await sessions.findById(replacement.id)).not.toBeNull();
    });

    test("should refuse to rotate a session that was already rotated", async () => {
      const learnerId = await insertLearner(testDatabase.dataSource);
      const oldSession = await saveSession(learnerId);
      await sessions.rotate(oldSession.id, generateSession(learnerId));
      const lateReplacement = generateSession(learnerId);

      const rotated = await sessions.rotate(oldSession.id, lateReplacement);

      expect(rotated).toBe(false);
      expect(await sessions.findById(lateReplacement.id)).toBeNull();
    });
  });

  describe("active sessions", () => {
    test("should leave out revoked and expired sessions", async () => {
      const learnerId = await insertLearner(testDatabase.dataSource);
      const activeSession = await saveSession(learnerId);
      await saveSession(learnerId, { revokedAt: new Date() });
      await saveSession(learnerId, {
        expiresAt: new Date(Date.now() - DAY_MS),
      });

      const activeSessions = await sessions.findActiveByUserId(learnerId);

      expect(activeSessions.map(({ id }) => id)).toEqual([activeSession.id]);
    });

    test("should revoke every other session of the learner and keep the current one", async () => {
      const learnerId = await insertLearner(testDatabase.dataSource);
      const otherLearnerId = await insertLearner(testDatabase.dataSource);
      const currentSession = await saveSession(learnerId);
      await saveSession(learnerId);
      const otherLearnerSession = await saveSession(otherLearnerId);

      await sessions.revokeAllByUserIdExcept(learnerId, currentSession.id);

      expect(
        (await sessions.findActiveByUserId(learnerId)).map(({ id }) => id),
      ).toEqual([currentSession.id]);
      expect(
        (await sessions.findActiveByUserId(otherLearnerId)).map(({ id }) => id),
      ).toEqual([otherLearnerSession.id]);
    });
  });
});
