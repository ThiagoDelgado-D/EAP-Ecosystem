import { randomUUID } from "node:crypto";
import type { DataSource } from "typeorm";
import type { UUID } from "domain-lib";
import { ResourceSortField, SortDirection } from "@learning-resource/domain";
import {
  LearningResourceEntity,
  TopicEntity,
  TypeOrmLearningResourceRepository,
  TypeOrmTopicRepository,
} from "@learning-resource/infrastructure";
import {
  createTestDatabase,
  testDatabaseEngine,
  uniqueViolationCode,
  type TestDatabase,
} from "../testing/create-test-database.js";
import { insertLearner } from "../testing/insert-learner.js";
import { insertResource } from "../testing/insert-resource.js";

type TopicEntities = ConstructorParameters<typeof TypeOrmTopicRepository>[0];
type LearningResourceEntities = ConstructorParameters<typeof TypeOrmLearningResourceRepository>[0];

describe(`portable queries on ${testDatabaseEngine}`, () => {
  let testDatabase: TestDatabase;
  let db: DataSource;
  let topics: TypeOrmTopicRepository;
  let resources: TypeOrmLearningResourceRepository;

  beforeAll(async () => {
    testDatabase = await createTestDatabase();
    db = testDatabase.dataSource;
    const topicEntities = db.getRepository(TopicEntity) as unknown as TopicEntities;
    const resourceEntities = db.getRepository(
      LearningResourceEntity,
    ) as unknown as LearningResourceEntities;
    topics = new TypeOrmTopicRepository(topicEntities);
    resources = new TypeOrmLearningResourceRepository(resourceEntities, topicEntities);
  });

  afterAll(async () => {
    await testDatabase.destroy();
  });

  const createLearner = (): Promise<UUID> => insertLearner(db);

  const createTopic = async (learnerId: UUID, name: string): Promise<UUID> => {
    const topicId = randomUUID() as UUID;
    await db
      .createQueryBuilder()
      .insert()
      .into("topics")
      .values({ id: topicId, userId: learnerId, name, color: "pine" })
      .execute();
    return topicId;
  };

  const createResource = (learnerId: UUID, title: string, topicIds: UUID[] = []) =>
    insertResource(db, learnerId, title, topicIds);

  describe("topics with their resource count", () => {
    test("should count each topic's resources, including topics with none", async () => {
      const learnerId = await createLearner();
      const databases = await createTopic(learnerId, "Databases");
      const networking = await createTopic(learnerId, "Networking");
      await createTopic(learnerId, "Compilers");
      await createResource(learnerId, "Intro to SQL", [databases]);
      await createResource(learnerId, "Indexes in depth", [databases, networking]);

      const learnerTopics = await topics.findAllByUserId(learnerId);

      expect(learnerTopics.map(({ name, resourceCount }) => ({ name, resourceCount }))).toEqual([
        { name: "Compilers", resourceCount: 0 },
        { name: "Databases", resourceCount: 2 },
        { name: "Networking", resourceCount: 1 },
      ]);
    });

    test("should place names starting with an accented letter among their unaccented neighbours", async () => {
      const learnerId = await createLearner();
      await createTopic(learnerId, "Compilers");
      await createTopic(learnerId, "Álgebra");
      await createTopic(learnerId, "Ética");
      await createTopic(learnerId, "Zoology");

      const learnerTopics = await topics.findAllByUserId(learnerId);

      expect(learnerTopics.map(({ name }) => name)).toEqual([
        "Álgebra",
        "Compilers",
        "Ética",
        "Zoology",
      ]);
    });

    test("should return dates as dates", async () => {
      const learnerId = await createLearner();
      await createTopic(learnerId, "Databases");

      const [topic] = await topics.findAllByUserId(learnerId);

      expect(topic?.createdAt).toBeInstanceOf(Date);
      expect(topic?.updatedAt).toBeInstanceOf(Date);
    });

    test("should leave out other learners' topics", async () => {
      const learnerId = await createLearner();
      const otherLearnerId = await createLearner();
      await createTopic(otherLearnerId, "Databases");

      expect(await topics.findAllByUserId(learnerId)).toEqual([]);
    });
  });

  describe("finding a topic by name", () => {
    test("should match a name in another case, accented letters included", async () => {
      const learnerId = await createLearner();
      await createTopic(learnerId, "Química orgánica");

      const topic = await topics.findByName(learnerId, "QUÍMICA ORGÁNICA");

      expect(topic?.name).toBe("Química orgánica");
    });

    test("should refuse a topic name the learner has in another case, accented letters included", async () => {
      const learnerId = await createLearner();
      await createTopic(learnerId, "Señales");

      await expect(createTopic(learnerId, "SEÑALES")).rejects.toMatchObject({
        driverError: { code: uniqueViolationCode },
      });
    });
  });

  describe("resources sorted by title", () => {
    test("should place titles starting with an accented letter among their unaccented neighbours", async () => {
      const learnerId = await createLearner();
      await createResource(learnerId, "Programación funcional");
      await createResource(learnerId, "Óptica");
      await createResource(learnerId, "Neurociencia");

      const { resources: sortedResources } = await resources.findWithFiltersAndCount(
        learnerId,
        {},
        { page: 1, pageSize: 10 },
        { field: ResourceSortField.TITLE, direction: SortDirection.ASC },
      );

      expect(sortedResources.map(({ title }) => title)).toEqual([
        "Neurociencia",
        "Óptica",
        "Programación funcional",
      ]);
    });
  });

  describe("searching the library", () => {
    const firstPage = { page: 1, pageSize: 10 };
    const byTitle = { field: ResourceSortField.TITLE, direction: SortDirection.ASC };

    test("should match part of a title in another case, accented letters included", async () => {
      const learnerId = await createLearner();
      await createResource(learnerId, "Introducción a la programación");
      await createResource(learnerId, "Compilers");

      const { resources: matches } = await resources.findWithFiltersAndCount(
        learnerId,
        { q: "PROGRAMACIÓN" },
        firstPage,
        byTitle,
      );

      expect(matches.map(({ title }) => title)).toEqual(["Introducción a la programación"]);
    });

    test("should keep to the learner's own resources", async () => {
      const learnerId = await createLearner();
      const otherLearnerId = await createLearner();
      await createResource(otherLearnerId, "Intro to SQL");

      const { resources: matches, total } = await resources.findWithFiltersAndCount(
        learnerId,
        { q: "sql" },
        firstPage,
        byTitle,
      );

      expect(matches).toEqual([]);
      expect(total).toBe(0);
    });

    test("should count every match of the search and the topic across pages, each resource once", async () => {
      const learnerId = await createLearner();
      const databases = await createTopic(learnerId, "Databases");
      const networking = await createTopic(learnerId, "Networking");
      await createResource(learnerId, "SQL basics", [databases, networking]);
      await createResource(learnerId, "SQL indexes", [databases]);
      await createResource(learnerId, "SQL joins", [databases]);
      await createResource(learnerId, "SQL on the wire", [networking]);
      await createResource(learnerId, "Normal forms", [databases]);

      const search = { q: "sql", topicIds: [databases, networking] };
      const secondPage = await resources.findWithFiltersAndCount(
        learnerId,
        search,
        { page: 2, pageSize: 2 },
        byTitle,
      );

      expect(secondPage.total).toBe(4);
      expect(secondPage.totalPages).toBe(2);
      expect(secondPage.resources.map(({ title }) => title)).toEqual(["SQL joins", "SQL on the wire"]);
    });
  });

  describe("similar titles", () => {
    test("should return the learner's titles similar enough to the query, closest first", async () => {
      const learnerId = await createLearner();
      await createResource(learnerId, "Intro to SQL");
      await createResource(learnerId, "Introduction to SQL");
      await createResource(learnerId, "Kubernetes in Action");

      const similarTitles = await resources.findSimilarTitles(learnerId, "intro to sql");

      expect(similarTitles).toEqual(["Intro to SQL", "Introduction to SQL"]);
    });

    test("should keep to the limit and to the learner's own resources", async () => {
      const learnerId = await createLearner();
      const otherLearnerId = await createLearner();
      await createResource(learnerId, "Intro to SQL");
      await createResource(learnerId, "Introduction to SQL");
      await createResource(otherLearnerId, "Intro to SQL");

      const similarTitles = await resources.findSimilarTitles(learnerId, "intro to sql", 1);

      expect(similarTitles).toEqual(["Intro to SQL"]);
    });

    test("should match accented titles regardless of case", async () => {
      const learnerId = await createLearner();
      await createResource(learnerId, "Pingüinos y señales");

      expect(await resources.findSimilarTitles(learnerId, "PINGÜINOS Y SEÑALES")).toEqual([
        "Pingüinos y señales",
      ]);
    });
  });
});
