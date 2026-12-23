import { faker } from "@faker-js/faker";
import {
  DEFAULT_ENABLED_MODULES,
  IdentityProvider,
  OPTIONAL_MODULES,
  WidgetKey,
} from "@user/domain";
import {
  generateEmail,
  generateIntakeAnswers,
  generateLocalIdentity,
  generateLocalProfile,
  generateUser,
} from "@user/application";
import {
  IdentityEntity,
  TypeOrmIdentityRepository,
  TypeOrmUserRepository,
  UserEntity,
} from "@user/infrastructure";
import {
  createTestDatabase,
  testDatabaseEngine,
  uniqueViolationCode,
  type TestDatabase,
} from "../testing/create-test-database.js";
import { insertLearner } from "../testing/insert-learner.js";

type UserEntities = ConstructorParameters<typeof TypeOrmUserRepository>[0];
type IdentityEntities = ConstructorParameters<typeof TypeOrmIdentityRepository>[0];

const userRepositories = (testDatabase: TestDatabase) => ({
  users: new TypeOrmUserRepository(
    testDatabase.dataSource.getRepository(
      UserEntity,
    ) as unknown as UserEntities,
  ),
  identities: new TypeOrmIdentityRepository(
    testDatabase.dataSource.getRepository(
      IdentityEntity,
    ) as unknown as IdentityEntities,
  ),
});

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
    expect(newLearner?.lastSeenVersion).toBeNull();
  });

  test("should remember the last app version the learner saw", async () => {
    const learner = generateUser();
    await users.save(learner);
    const seenVersion = faker.system.semver();

    await users.update({ ...learner, lastSeenVersion: seenVersion });

    const savedLearner = await users.findById(learner.id);
    expect(savedLearner?.lastSeenVersion).toBe(seenVersion);
  });
});

describe(`local profiles on ${testDatabaseEngine}`, () => {
  let testDatabase: TestDatabase;
  let users: TypeOrmUserRepository;
  let identities: TypeOrmIdentityRepository;

  beforeAll(async () => {
    testDatabase = await createTestDatabase();
    ({ users, identities } = userRepositories(testDatabase));
  });

  afterAll(async () => {
    await testDatabase.destroy();
  });

  test("should keep a profile with only a first name", async () => {
    const localProfile = generateLocalProfile();
    await users.save(localProfile);

    const savedProfile = await users.findById(localProfile.id);

    expect(savedProfile?.firstName).toBe(localProfile.firstName);
    expect(savedProfile?.email).toBeNull();
    expect(savedProfile?.lastName).toBeNull();
  });

  test("should keep several profiles without an email", async () => {
    const firstProfile = generateLocalProfile();
    const secondProfile = generateLocalProfile();

    await users.save(firstProfile);
    await users.save(secondProfile);

    expect(await users.findById(firstProfile.id)).not.toBeNull();
    expect(await users.findById(secondProfile.id)).not.toBeNull();
  });

  test("should still refuse two learners with the same email", async () => {
    const sharedEmail = generateEmail();
    await users.save(generateUser({ email: sharedEmail }));

    await expect(
      users.save(generateUser({ email: sharedEmail })),
    ).rejects.toMatchObject({ code: uniqueViolationCode });
  });

  test("should never return a profile without an email when looking one up by email", async () => {
    await users.save(generateLocalProfile());

    expect(await users.findByEmail(generateEmail())).toBeNull();
  });

  test("should find the profile's local identity by the profile's own id", async () => {
    const localProfile = generateLocalProfile();
    await users.save(localProfile);
    const localIdentity = generateLocalIdentity(localProfile);
    await identities.save(localIdentity);

    const foundIdentity = await identities.findByProvider(
      IdentityProvider.LOCAL,
      localProfile.id,
    );

    expect(foundIdentity?.userId).toBe(localProfile.id);
  });
});

describe(`the local identity on ${testDatabaseEngine}`, () => {
  let testDatabase: TestDatabase;
  let users: TypeOrmUserRepository;
  let identities: TypeOrmIdentityRepository;

  beforeAll(async () => {
    testDatabase = await createTestDatabase();
    ({ users, identities } = userRepositories(testDatabase));
  });

  afterAll(async () => {
    await testDatabase.destroy();
  });

  test("should find no local identity before the profile exists, even with other learners", async () => {
    const magicLinkLearner = generateUser();
    await users.save(magicLinkLearner);
    await identities.save({
      ...generateLocalIdentity(magicLinkLearner),
      provider: IdentityProvider.MAGIC_LINK,
      providerSubject: magicLinkLearner.email ?? generateEmail(),
    });

    expect(
      await identities.findOneByProvider(IdentityProvider.LOCAL),
    ).toBeNull();
  });

  test("should find the profile's local identity without knowing its id", async () => {
    const localProfile = generateLocalProfile();
    await users.save(localProfile);
    await identities.save(generateLocalIdentity(localProfile));

    const foundIdentity = await identities.findOneByProvider(
      IdentityProvider.LOCAL,
    );

    expect(foundIdentity?.userId).toBe(localProfile.id);
  });
});
