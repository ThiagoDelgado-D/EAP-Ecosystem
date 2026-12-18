import { randomUUID } from "node:crypto";
import type { DataSource } from "typeorm";
import type { UUID } from "domain-lib";

export const insertLearningPath = async (
  db: DataSource,
  learnerId: UUID,
  title: string,
): Promise<UUID> => {
  const pathId = randomUUID() as UUID;
  await db
    .createQueryBuilder()
    .insert()
    .into("learning_paths")
    .values({
      id: pathId,
      userId: learnerId,
      title,
      mode: "sequential",
      source: "manual",
    })
    .execute();
  return pathId;
};
