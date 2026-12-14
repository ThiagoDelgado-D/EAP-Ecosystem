import type { UUID } from "domain-lib";
import { NodeProgress } from "@learning-resource/domain";
import {
  generateLearningPath,
  generateLearningPathNode,
} from "@learning-resource/application";
import {
  LearningPathEdgeEntity,
  LearningPathEntity,
  LearningPathNodeEntity,
  TypeOrmLearningPathRepository,
} from "@learning-resource/infrastructure";
import {
  createTestDatabase,
  testDatabaseEngine,
  type TestDatabase,
} from "../testing/create-test-database.js";
import { insertLearner } from "../testing/insert-learner.js";
import { insertResource } from "../testing/insert-resource.js";

type PathEntities = ConstructorParameters<
  typeof TypeOrmLearningPathRepository
>[0];
type NodeEntities = ConstructorParameters<
  typeof TypeOrmLearningPathRepository
>[1];
type EdgeEntities = ConstructorParameters<
  typeof TypeOrmLearningPathRepository
>[2];

describe(`learning paths on ${testDatabaseEngine}`, () => {
  let testDatabase: TestDatabase;
  let learningPaths: TypeOrmLearningPathRepository;

  beforeAll(async () => {
    testDatabase = await createTestDatabase();
    const db = testDatabase.dataSource;
    learningPaths = new TypeOrmLearningPathRepository(
      db.getRepository(LearningPathEntity) as unknown as PathEntities,
      db.getRepository(LearningPathNodeEntity) as unknown as NodeEntities,
      db.getRepository(LearningPathEdgeEntity) as unknown as EdgeEntities,
    );
  });

  afterAll(async () => {
    await testDatabase.destroy();
  });

  const createLearner = (): Promise<UUID> =>
    insertLearner(testDatabase.dataSource);

  const createPath = async (learnerId: UUID): Promise<UUID> => {
    const path = await learningPaths.save(
      generateLearningPath({ userId: learnerId }),
    );
    return path.id;
  };

  const addStep = (
    pathId: UUID,
    progress: NodeProgress,
    learningResourceId?: UUID,
  ) =>
    learningPaths.saveNode(
      generateLearningPathNode(
        learningResourceId
          ? { pathId, progress, learningResourceId }
          : { pathId, progress },
      ),
    );

  describe("progress of each path", () => {
    test("should count every step, the done ones and the ones linked to a resource", async () => {
      const learnerId = await createLearner();
      const linkedResourceId = await insertResource(
        testDatabase.dataSource,
        learnerId,
        "Intro to SQL",
      );
      const pathId = await createPath(learnerId);
      await addStep(pathId, NodeProgress.DONE, linkedResourceId);
      await addStep(pathId, NodeProgress.DONE);
      await addStep(pathId, NodeProgress.IN_PROGRESS, linkedResourceId);
      await addStep(pathId, NodeProgress.PENDING);

      const [path] = await learningPaths.findAllByUserId(learnerId);

      expect(path?.stats).toEqual({ total: 4, done: 2, linked: 2 });
    });

    test("should count the same progress the steps themselves add up to", async () => {
      const learnerId = await createLearner();
      const linkedResourceId = await insertResource(
        testDatabase.dataSource,
        learnerId,
        "Intro to SQL",
      );
      const pathId = await createPath(learnerId);
      await addStep(pathId, NodeProgress.DONE, linkedResourceId);
      await addStep(pathId, NodeProgress.PENDING);
      await addStep(pathId, NodeProgress.IN_PROGRESS);

      const [counted] = await learningPaths.findAllByUserId(learnerId);
      const [withSteps] =
        await learningPaths.findAllByUserIdWithNodes(learnerId);

      expect(counted?.stats).toEqual(withSteps?.path.stats);
    });

    test("should give a path with no steps zero progress", async () => {
      const learnerId = await createLearner();
      await createPath(learnerId);

      const [path] = await learningPaths.findAllByUserId(learnerId);

      expect(path?.stats).toEqual({ total: 0, done: 0, linked: 0 });
    });

    test("should keep each path's steps to that path", async () => {
      const learnerId = await createLearner();
      const startedPathId = await createPath(learnerId);
      const untouchedPathId = await createPath(learnerId);
      await addStep(startedPathId, NodeProgress.DONE);
      await addStep(untouchedPathId, NodeProgress.PENDING);
      await addStep(untouchedPathId, NodeProgress.PENDING);

      const statsByPathId = new Map(
        (await learningPaths.findAllByUserId(learnerId)).map((path) => [
          path.id,
          path.stats,
        ]),
      );

      expect(statsByPathId.get(startedPathId)).toEqual({
        total: 1,
        done: 1,
        linked: 0,
      });
      expect(statsByPathId.get(untouchedPathId)).toEqual({
        total: 2,
        done: 0,
        linked: 0,
      });
    });
  });
});
