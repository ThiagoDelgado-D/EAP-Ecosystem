import type { UUID } from "domain-lib";

export interface LearningResourceOwnershipPort {
  verifyResourceOwnership(resourceId: UUID, userId: UUID): Promise<boolean>;
}
