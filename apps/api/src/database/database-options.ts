import type { ConfigService } from "@nestjs/config";
import type { TypeOrmModuleOptions } from "@nestjs/typeorm";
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

const entities = [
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

const postgresOptions = (configService: ConfigService): TypeOrmModuleOptions => ({
  type: "postgres",
  host: configService.getOrThrow<string>("DB_HOST"),
  port: parseInt(configService.getOrThrow<string>("DB_PORT"), 10),
  username: configService.getOrThrow<string>("DB_USER"),
  password: configService.getOrThrow<string>("DB_PASSWORD"),
  database: configService.getOrThrow<string>("DB_NAME"),
  entities,
  synchronize: false,
});

export const databaseOptions = (
  configService: ConfigService,
): TypeOrmModuleOptions => {
  return postgresOptions(configService);
};
