import type {
  ITopicRepository,
  Topic,
  TopicTone,
  TopicWithUsage,
} from "@learning-resource/domain";
import { type Repository } from "typeorm";
import { TopicEntity } from "../entities/topic.entity.js";
import type { UUID } from "domain-lib";

interface ResourceCountRow {
  t_id: string;
  resourceCount: number | string;
}

export class TypeOrmTopicRepository implements ITopicRepository {
  constructor(private readonly repository: Repository<TopicEntity>) {}

  async save(topic: Topic): Promise<void> {
    const entity = this.toEntity(topic);
    await this.repository.save(entity);
  }

  async update(id: UUID, topic: Partial<Topic>): Promise<void> {
    await this.repository.update(id, topic);
  }

  async delete(id: UUID): Promise<void> {
    await this.repository.delete(id);
  }

  async findById(id: UUID): Promise<Topic | null> {
    const entity = await this.repository.findOne({ where: { id } });

    if (!entity) return null;
    return this.toDomain(entity);
  }

  async findAllByUserId(userId: UUID): Promise<TopicWithUsage[]> {
    const { entities, raw } = await this.repository
      .createQueryBuilder("t")
      .leftJoin("learning_resource_topics", "lrt", 'lrt."topicId" = t.id')
      .addSelect('COUNT(lrt."learningResourceId")', "resourceCount")
      .where("t.userId = :userId", { userId })
      .groupBy("t.id")
      .orderBy("LOWER(unaccent(t.name))")
      .getRawAndEntities<ResourceCountRow>();

    const resourceCountByTopic = new Map(
      raw.map((row) => [row.t_id, Number(row.resourceCount)]),
    );
    return entities.map((entity) => ({
      id: entity.id as UUID,
      userId: entity.userId as UUID,
      name: entity.name,
      color: entity.color as TopicTone,
      resourceCount: resourceCountByTopic.get(entity.id) ?? 0,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    }));
  }

  async findByName(userId: UUID, name: string): Promise<Topic | null> {
    const entity = await this.repository
      .createQueryBuilder("t")
      .where("t.userId = :userId", { userId })
      .andWhere("LOWER(t.name) = LOWER(:name)", { name })
      .getOne();

    if (!entity) return null;
    return this.toDomain(entity);
  }

  private toDomain(entity: TopicEntity): Topic {
    return {
      id: entity.id as UUID,
      userId: entity.userId as UUID,
      name: entity.name,
      color: entity.color as TopicTone,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    };
  }

  private toEntity(topic: Topic): TopicEntity {
    const entity = new TopicEntity();
    entity.id = topic.id;
    entity.userId = topic.userId;
    entity.name = topic.name;
    entity.color = topic.color;
    entity.createdAt = topic.createdAt;
    entity.updatedAt = topic.updatedAt;
    return entity;
  }
}
