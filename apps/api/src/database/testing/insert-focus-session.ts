import { randomUUID } from "node:crypto";
import type { DataSource } from "typeorm";
import type { UUID } from "domain-lib";

const PLANNED_MINUTES = 25;

export const insertFocusSession = async (
  db: DataSource,
  learnerId: UUID,
  startedAt: Date,
  completedAt: Date | null = null,
): Promise<UUID> => {
  const sessionId = randomUUID() as UUID;
  await db
    .createQueryBuilder()
    .insert()
    .into("pomodoro_sessions")
    .values({
      id: sessionId,
      userId: learnerId,
      startedAt,
      completedAt,
      plannedMin: PLANNED_MINUTES,
    })
    .execute();
  return sessionId;
};
