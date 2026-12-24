import { randomUUID } from "node:crypto";
import { faker } from "@faker-js/faker";
import type { UUID } from "domain-lib";
import { LearningResourceEntity } from "@learning-resource/infrastructure";
import { TypeOrmLearningResourceOwnershipAdapter } from "../../pomodoro/typeorm-learning-resource-ownership-adapter.js";
import {
  createTestDatabase,
  testDatabaseEngine,
  type TestDatabase,
} from "../testing/create-test-database.js";
import { insertLearner } from "../testing/insert-learner.js";
import { insertResource } from "../testing/insert-resource.js";

type ResourceEntities = ConstructorParameters<
  typeof TypeOrmLearningResourceOwnershipAdapter
>[0];

describe(`learning resource ownership on ${testDatabaseEngine}`, () => {
  let testDatabase: TestDatabase;
  let resourceOwnership: TypeOrmLearningResourceOwnershipAdapter;

  beforeAll(async () => {
    testDatabase = await createTestDatabase();
    resourceOwnership = new TypeOrmLearningResourceOwnershipAdapter(
      testDatabase.dataSource.getRepository(
        LearningResourceEntity,
      ) as unknown as ResourceEntities,
    );
  });

  afterAll(async () => {
    await testDatabase.destroy();
  });

  test("confirms a resource that belongs to the learner", async () => {
    const learnerId = await insertLearner(testDatabase.dataSource);
    const ownedResourceId = await insertResource(
      testDatabase.dataSource,
      learnerId,
      faker.lorem.words(3),
    );

    await expect(
      resourceOwnership.verifyResourceOwnership(ownedResourceId, learnerId),
    ).resolves.toBe(true);
  });

  test("rejects a resource that belongs to another learner", async () => {
    const learnerId = await insertLearner(testDatabase.dataSource);
    const anotherLearnerId = await insertLearner(testDatabase.dataSource);
    const foreignResourceId = await insertResource(
      testDatabase.dataSource,
      anotherLearnerId,
      faker.lorem.words(4),
    );

    await expect(
      resourceOwnership.verifyResourceOwnership(foreignResourceId, learnerId),
    ).resolves.toBe(false);
  });

  test("rejects a resource that does not exist", async () => {
    const learnerId = await insertLearner(testDatabase.dataSource);
    const missingResourceId = randomUUID() as UUID;

    await expect(
      resourceOwnership.verifyResourceOwnership(missingResourceId, learnerId),
    ).resolves.toBe(false);
  });
});
