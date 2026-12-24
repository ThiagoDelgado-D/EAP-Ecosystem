import { faker } from "@faker-js/faker";
import type { UUID } from "domain-lib";
import {
  generateLearningPath,
  generateLearningPathNode,
} from "@learning-resource/application";
import {
  LearningPathEdgeEntity,
  LearningPathEntity,
  LearningPathNodeEntity,
  LearningResourceEntity,
  TypeOrmLearningPathRepository,
} from "@learning-resource/infrastructure";
import { loadActivePathGraph } from "../../learning-path/learning-path-graph-loader.js";
import {
  createTestDatabase,
  testDatabaseEngine,
  type TestDatabase,
} from "../testing/create-test-database.js";
import { insertLearner } from "../testing/insert-learner.js";
import { insertResource } from "../testing/insert-resource.js";

type PathEntities = Parameters<typeof loadActivePathGraph>[1];
type NodeEntities = Parameters<typeof loadActivePathGraph>[2];
type EdgeEntities = Parameters<typeof loadActivePathGraph>[3];
type ResourceEntities = Parameters<typeof loadActivePathGraph>[4];
type PathRepositoryEntities = ConstructorParameters<
  typeof TypeOrmLearningPathRepository
>;

describe(`active learning path graph on ${testDatabaseEngine}`, () => {
  let testDatabase: TestDatabase;
  let learningPaths: TypeOrmLearningPathRepository;

  beforeAll(async () => {
    testDatabase = await createTestDatabase();
    const db = testDatabase.dataSource;
    learningPaths = new TypeOrmLearningPathRepository(
      db.getRepository(LearningPathEntity) as unknown as PathRepositoryEntities[0],
      db.getRepository(LearningPathNodeEntity) as unknown as PathRepositoryEntities[1],
      db.getRepository(LearningPathEdgeEntity) as unknown as PathRepositoryEntities[2],
    );
  });

  afterAll(async () => {
    await testDatabase.destroy();
  });

  const loadGraph = (learnerId: UUID) => {
    const db = testDatabase.dataSource;
    return loadActivePathGraph(
      learnerId,
      db.getRepository(LearningPathEntity) as unknown as PathEntities,
      db.getRepository(LearningPathNodeEntity) as unknown as NodeEntities,
      db.getRepository(LearningPathEdgeEntity) as unknown as EdgeEntities,
      db.getRepository(LearningResourceEntity) as unknown as ResourceEntities,
    );
  };

  const addLinkedStep = async (learnerId: UUID, learningResourceId: UUID) => {
    const path = await learningPaths.save(
      generateLearningPath({ userId: learnerId }),
    );
    return learningPaths.saveNode(
      generateLearningPathNode({ pathId: path.id, learningResourceId }),
    );
  };

  test("loads the resource behind a step the learner linked to their own resource", async () => {
    const learnerId = await insertLearner(testDatabase.dataSource);
    const ownedResourceId = await insertResource(
      testDatabase.dataSource,
      learnerId,
      faker.lorem.words(3),
    );
    await addLinkedStep(learnerId, ownedResourceId);

    const graph = await loadGraph(learnerId);

    expect(graph?.resourceById.has(ownedResourceId)).toBe(true);
  });

  test("leaves out a resource of another learner that a step points to", async () => {
    const learnerId = await insertLearner(testDatabase.dataSource);
    const anotherLearnerId = await insertLearner(testDatabase.dataSource);
    const foreignResourceId = await insertResource(
      testDatabase.dataSource,
      anotherLearnerId,
      faker.lorem.words(4),
    );
    const linkedStep = await addLinkedStep(learnerId, foreignResourceId);

    const graph = await loadGraph(learnerId);

    expect(graph?.nodeById.has(linkedStep.id)).toBe(true);
    expect(graph?.resourceById.has(foreignResourceId)).toBe(false);
  });
});
