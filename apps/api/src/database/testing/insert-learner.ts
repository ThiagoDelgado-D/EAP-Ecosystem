import { randomUUID } from "node:crypto";
import type { DataSource } from "typeorm";
import type { UUID } from "domain-lib";

export const insertLearner = async (db: DataSource): Promise<UUID> => {
  const learnerId = randomUUID() as UUID;
  await db
    .createQueryBuilder()
    .insert()
    .into("users", ["id", "email", "firstName", "lastName"])
    .values({
      id: learnerId,
      email: `${learnerId}@example.test`,
      firstName: "Learner",
      lastName: "Local",
    })
    .execute();
  return learnerId;
};
