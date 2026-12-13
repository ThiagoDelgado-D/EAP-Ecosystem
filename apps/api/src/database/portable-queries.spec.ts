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
import { createDbMock } from "./testing/create-db-mock.js";

type TopicEntities = ConstructorParameters<typeof TypeOrmTopicRepository>[0];
type LearningResourceEntities = ConstructorParameters<typeof TypeOrmLearningResourceRepository>[0];

describe("portable queries on SQLite", () => {
  let db: DataSource;
  let topics: TypeOrmTopicRepository;
  let resources: TypeOrmLearningResourceRepository;

  beforeAll(async () => {
    db = await createDbMock();
    const topicEntities = db.getRepository(TopicEntity) as unknown as TopicEntities;
    const resourceEntities = db.getRepository(
      LearningResourceEntity,
    ) as unknown as LearningResourceEntities;
    topics = new TypeOrmTopicRepository(topicEntities);
    resources = new TypeOrmLearningResourceRepository(resourceEntities, topicEntities);
  });

  afterAll(async () => {
    await db.destroy();
  });

  const createLearner = async (): Promise<UUID> => {
    const learnerId = randomUUID() as UUID;
    await db.query(
      `INSERT INTO users (id, email, "firstName", "lastName") VALUES (?, ?, 'Learner', 'Local')`,
      [learnerId, `${learnerId}@example.test`],
    );
    return learnerId;
  };

  const createTopic = async (learnerId: UUID, name: string): Promise<string> => {
    const topicId = randomUUID();
    await db.query(`INSERT INTO topics (id, "userId", name, color) VALUES (?, ?, ?, 'pine')`, [
      topicId,
      learnerId,
      name,
    ]);
    return topicId;
  };

  const createResource = async (learnerId: UUID, title: string, topicIds: string[] = []) => {
    const resourceTypeId = randomUUID();
    await db.query(
      `INSERT INTO resource_types (id, code, "displayName") VALUES (?, ?, 'Article')`,
      [resourceTypeId, `article-${resourceTypeId}`],
    );
    const resourceId = randomUUID();
    await db.query(
      `INSERT INTO learning_resources (id, "userId", title, difficulty, "energyLevel", status, "resourceTypeId")
       VALUES (?, ?, ?, 'easy', 'low', 'pending', ?)`,
      [resourceId, learnerId, title, resourceTypeId],
    );
    for (const topicId of topicIds) {
      await db.query(
        `INSERT INTO learning_resource_topics ("learningResourceId", "topicId") VALUES (?, ?)`,
        [resourceId, topicId],
      );
    }
  };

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
      await createTopic(learnerId, "Álgebra");

      const topic = await topics.findByName(learnerId, "ÁLGEBRA");

      expect(topic?.name).toBe("Álgebra");
    });

    test("should refuse a topic name the learner has in another case, accented letters included", async () => {
      const learnerId = await createLearner();
      await createTopic(learnerId, "Álgebra");

      await expect(createTopic(learnerId, "ÁLGEBRA")).rejects.toThrow("UNIQUE constraint failed");
    });
  });

  describe("resources sorted by title", () => {
    test("should place titles starting with an accented letter among their unaccented neighbours", async () => {
      const learnerId = await createLearner();
      await createResource(learnerId, "Compilers");
      await createResource(learnerId, "Álgebra lineal");
      await createResource(learnerId, "Zoology");

      const { resources: sortedResources } = await resources.findWithFiltersAndCount(
        learnerId,
        {},
        { page: 1, pageSize: 10 },
        { field: ResourceSortField.TITLE, direction: SortDirection.ASC },
      );

      expect(sortedResources.map(({ title }) => title)).toEqual([
        "Álgebra lineal",
        "Compilers",
        "Zoology",
      ]);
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
      await createResource(learnerId, "Álgebra lineal");

      expect(await resources.findSimilarTitles(learnerId, "ÁLGEBRA LINEAL")).toEqual([
        "Álgebra lineal",
      ]);
    });
  });
});
