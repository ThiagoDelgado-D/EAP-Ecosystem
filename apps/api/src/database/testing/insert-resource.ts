import { randomUUID } from "node:crypto";
import type { DataSource } from "typeorm";
import type { UUID } from "domain-lib";

export const insertResource = async (
  db: DataSource,
  learnerId: UUID,
  title: string,
  topicIds: UUID[] = [],
): Promise<UUID> => {
  const resourceTypeId = randomUUID();
  await db
    .createQueryBuilder()
    .insert()
    .into("resource_types")
    .values({ id: resourceTypeId, code: `article-${resourceTypeId}`, displayName: "Article" })
    .execute();

  const resourceId = randomUUID() as UUID;
  await db
    .createQueryBuilder()
    .insert()
    .into("learning_resources")
    .values({
      id: resourceId,
      userId: learnerId,
      title,
      difficulty: "easy",
      energyLevel: "low",
      status: "pending",
      resourceTypeId,
    })
    .execute();

  if (topicIds.length > 0) {
    await db
      .createQueryBuilder()
      .insert()
      .into("learning_resource_topics")
      .values(topicIds.map((topicId) => ({ learningResourceId: resourceId, topicId })))
      .execute();
  }

  return resourceId;
};
