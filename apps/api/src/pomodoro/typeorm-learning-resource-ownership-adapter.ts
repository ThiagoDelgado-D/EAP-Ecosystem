import type { UUID } from "domain-lib";
import type { LearningResourceOwnershipPort } from "@pomodoro/domain";
import { LearningResourceEntity } from "@learning-resource/infrastructure";
import type { Repository } from "typeorm";

export class TypeOrmLearningResourceOwnershipAdapter
  implements LearningResourceOwnershipPort
{
  constructor(
    private readonly resourceRepository: Repository<LearningResourceEntity>,
  ) {}

  async verifyResourceOwnership(resourceId: UUID, userId: UUID): Promise<boolean> {
    const count = await this.resourceRepository.count({
      where: { id: resourceId, userId },
    });
    return count > 0;
  }
}
