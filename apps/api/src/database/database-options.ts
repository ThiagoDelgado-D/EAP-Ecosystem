import type { ConfigService } from "@nestjs/config";
import type { TypeOrmModuleOptions } from "@nestjs/typeorm";
import EncryptedSqlite from "better-sqlite3-multiple-ciphers";
import { trigramSimilarity, unicodeLower } from "infrastructure-lib";
import {
  LearningResourceEntity,
  TopicEntity,
  ResourceTypeEntity,
  LearningPathEntity,
  LearningPathNodeEntity,
  LearningPathEdgeEntity,
  ResourceRelationEntity,
} from "@learning-resource/infrastructure";
import {
  IdentityEntity,
  SessionEntity,
  SignInChallengeEntity,
  UserEntity,
} from "@user/infrastructure";
import {
  PomodoroSessionEntity,
  SegmentEntity as PomodoroSegmentEntity,
  BreakEntity as PomodoroBreakEntity,
} from "@pomodoro/infrastructure";
import { RecommendationContextEntity } from "@recommendation/infrastructure";
import { sqliteMigrations } from "./migrations/sqlite/index.js";

export const databaseEntities = [
  LearningResourceEntity,
  TopicEntity,
  ResourceTypeEntity,
  LearningPathEntity,
  LearningPathNodeEntity,
  LearningPathEdgeEntity,
  ResourceRelationEntity,
  UserEntity,
  IdentityEntity,
  SignInChallengeEntity,
  SessionEntity,
  PomodoroSessionEntity,
  PomodoroSegmentEntity,
  PomodoroBreakEntity,
  RecommendationContextEntity,
];

let databaseKeyFromShell: string | undefined;

export const useDatabaseKeyFromShell = (key: string | undefined): void => {
  databaseKeyFromShell = key;
};

const DATABASE_KEY_PATTERN = /^[0-9a-f]{64}$/i;

export class InvalidDatabaseKeyError extends Error {
  constructor() {
    super("DB_KEY must be a 256-bit key written as 64 hexadecimal characters");
    this.name = "InvalidDatabaseKeyError";
  }
}

export const registerSqlFunctions = (database: EncryptedSqlite.Database): void => {
  database.function("lower", { deterministic: true }, unicodeLower);
  database.function("similarity", { deterministic: true }, trigramSimilarity);
};

const prepareEncryptedDatabase =
  (key: string) =>
  (database: EncryptedSqlite.Database): void => {
    database.pragma("cipher = 'sqlcipher'");
    database.pragma(`key = "x'${key}'"`);
    database.pragma("temp_store = MEMORY");
    registerSqlFunctions(database);
  };

const sqliteOptions = (configService: ConfigService): TypeOrmModuleOptions => {
  const key = databaseKeyFromShell ?? configService.getOrThrow<string>("DB_KEY");
  if (!DATABASE_KEY_PATTERN.test(key)) {
    throw new InvalidDatabaseKeyError();
  }

  return {
    type: "better-sqlite3",
    driver: EncryptedSqlite,
    database: configService.getOrThrow<string>("DB_PATH"),
    prepareDatabase: prepareEncryptedDatabase(key),
    enableWAL: true,
    entities: databaseEntities,
    migrations: sqliteMigrations,
    migrationsRun: true,
    retryAttempts: 0,
    synchronize: false,
  };
};

const postgresOptions = (configService: ConfigService): TypeOrmModuleOptions => ({
  type: "postgres",
  host: configService.getOrThrow<string>("DB_HOST"),
  port: parseInt(configService.getOrThrow<string>("DB_PORT"), 10),
  username: configService.getOrThrow<string>("DB_USER"),
  password: configService.getOrThrow<string>("DB_PASSWORD"),
  database: configService.getOrThrow<string>("DB_NAME"),
  entities: databaseEntities,
  synchronize: false,
});

export const databaseOptions = (
  configService: ConfigService,
): TypeOrmModuleOptions => {
  if (configService.get<string>("DB_TYPE") === "sqlite") {
    return sqliteOptions(configService);
  }
  return postgresOptions(configService);
};
