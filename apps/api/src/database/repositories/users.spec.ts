import { faker } from "@faker-js/faker";
import {
  DEFAULT_ENABLED_MODULES,
  OPTIONAL_MODULES,
  WidgetKey,
} from "@user/domain";
import { generateIntakeAnswers, generateUser } from "@user/application";
import { TypeOrmUserRepository, UserEntity } from "@user/infrastructure";
import {
  createTestDatabase,
  testDatabaseEngine,
  type TestDatabase,
} from "../testing/create-test-database.js";
import { insertLearner } from "../testing/insert-learner.js";

type UserEntities = ConstructorParameters<typeof TypeOrmUserRepository>[0];

describe(`learner preferences on ${testDatabaseEngine}`, () => {
  let testDatabase: TestDatabase;
  let users: TypeOrmUserRepository;

  beforeAll(async () => {
    testDatabase = await createTestDatabase();
    users = new TypeOrmUserRepository(
      testDatabase.dataSource.getRepository(
        UserEntity,
      ) as unknown as UserEntities,
    );
  });

  afterAll(async () => {
    await testDatabase.destroy();
  });

  test("should read the modules, widgets and intake answers back as they were saved", async () => {
    const learner = generateUser({
      enabledModules: faker.helpers.arrayElements(OPTIONAL_MODULES, {
        min: 1,
        max: 2,
      }),
      widgetConfig: faker.helpers.arrayElements(Object.values(WidgetKey), {
        min: 2,
        max: 3,
      }),
      intake: generateIntakeAnswers(),
    });
    await users.save(learner);

    const savedLearner = await users.findById(learner.id);

    expect(savedLearner?.enabledModules).toEqual(learner.enabledModules);
    expect(savedLearner?.widgetConfig).toEqual(learner.widgetConfig);
    expect(savedLearner?.intake).toEqual(learner.intake);
  });

  test("should keep a learner who turned every module off with none", async () => {
    const learner = generateUser({ enabledModules: [], widgetConfig: [] });
    await users.save(learner);

    const savedLearner = await users.findById(learner.id);

    expect(savedLearner?.enabledModules).toEqual([]);
    expect(savedLearner?.widgetConfig).toEqual([]);
  });

  test("should clear the intake answers", async () => {
    const learner = generateUser({ intake: generateIntakeAnswers() });
    await users.save(learner);

    await users.update({ ...learner, intake: null });

    expect((await users.findById(learner.id))?.intake).toBeNull();
  });

  test("should start a new learner with the default modules and no widgets", async () => {
    const learnerId = await insertLearner(testDatabase.dataSource);

    const newLearner = await users.findById(learnerId);

    expect(newLearner?.enabledModules).toEqual([...DEFAULT_ENABLED_MODULES]);
    expect(newLearner?.widgetConfig).toEqual([]);
    expect(newLearner?.intake).toBeNull();
  });
});
