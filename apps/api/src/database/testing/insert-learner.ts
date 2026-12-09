import { randomUUID } from "node:crypto";
import type { DataSource } from "typeorm";

export const insertLearner = async (db: DataSource): Promise<string> => {
  const learnerId = randomUUID();
  await db.query(
    `INSERT INTO users (id, email, "firstName", "lastName") VALUES (?, ?, 'Learner', 'Local')`,
    [learnerId, `${learnerId}@example.test`],
  );
  return learnerId;
};
