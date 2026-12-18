import { join } from "node:path";
import { faker } from "@faker-js/faker";
import EncryptedSqlite from "better-sqlite3-multiple-ciphers";
import { DataSource } from "typeorm";
import type { UUID } from "domain-lib";
import {
  databaseEntities,
  prepareEncryptedDatabase,
} from "../../database/database-options.js";
import { sqliteMigrations } from "../../database/migrations/sqlite/index.js";
import { insertFocusSession } from "../../database/testing/insert-focus-session.js";
import { insertLearner } from "../../database/testing/insert-learner.js";
import { insertLocalIdentity } from "../../database/testing/insert-local-identity.js";
import { insertLearningPath } from "../../database/testing/insert-learning-path.js";
import { insertResource } from "../../database/testing/insert-resource.js";

export interface SeededLearner {
  learnerId: UUID;
  resourceTitles: string[];
  focusSessions: number;
  learningPaths: number;
}

export interface LearnerDatabase {
  dataSource: DataSource;
  connection: EncryptedSqlite.Database;
  learner: SeededLearner;
}

export const connectionOf = (
  dataSource: DataSource,
): EncryptedSqlite.Database =>
  (
    dataSource.driver as unknown as {
      databaseConnection: EncryptedSqlite.Database;
    }
  ).databaseConnection;

const FOCUS_SESSION_MINUTES = 25;

export const seedLearner = async (
  dataSource: DataSource,
): Promise<SeededLearner> => {
  const learnerId = await insertLearner(dataSource);
  await insertLocalIdentity(dataSource, learnerId);

  const resourceTitles = faker.helpers.uniqueArray(
    () => faker.book.title(),
    faker.number.int({ min: 3, max: 12 }),
  );
  for (const title of resourceTitles) {
    await insertResource(dataSource, learnerId, title);
  }

  const learningPaths = faker.number.int({ min: 1, max: 4 });
  for (let path = 0; path < learningPaths; path++) {
    await insertLearningPath(
      dataSource,
      learnerId,
      `${faker.hacker.adjective()} ${faker.hacker.noun()}`,
    );
  }

  const focusSessions = faker.number.int({ min: 1, max: 20 });
  for (let session = 0; session < focusSessions; session++) {
    const startedAt = faker.date.recent({ days: 30 });
    await insertFocusSession(
      dataSource,
      learnerId,
      startedAt,
      new Date(startedAt.getTime() + FOCUS_SESSION_MINUTES * 60_000),
    );
  }

  return { learnerId, resourceTitles, focusSessions, learningPaths };
};

export const openLearnerDatabase = async (
  folder: string,
  databaseKey: string,
): Promise<LearnerDatabase> => {
  const dataSource = new DataSource({
    type: "better-sqlite3",
    driver: EncryptedSqlite,
    database: join(folder, "cauce.db"),
    prepareDatabase: prepareEncryptedDatabase(databaseKey),
    enableWAL: true,
    entities: databaseEntities,
    migrations: sqliteMigrations,
    migrationsRun: true,
  });
  await dataSource.initialize();
  const learner = await seedLearner(dataSource);
  return { dataSource, connection: connectionOf(dataSource), learner };
};
