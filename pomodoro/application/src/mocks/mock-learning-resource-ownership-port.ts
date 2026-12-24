import type { UUID } from "domain-lib";
import type { LearningResourceOwnershipPort } from "@pomodoro/domain";

export interface MockedLearningResourceOwnershipPort
  extends LearningResourceOwnershipPort {
  ownedResources: Set<string>;
  grantResourceOwnership(resourceId: UUID, userId: UUID): void;
  reset(): void;
}

export function mockLearningResourceOwnershipPort(): MockedLearningResourceOwnershipPort {
  return {
    ownedResources: new Set(),

    async verifyResourceOwnership(resourceId: UUID, userId: UUID): Promise<boolean> {
      return this.ownedResources.has(`${resourceId}:${userId}`);
    },

    grantResourceOwnership(resourceId: UUID, userId: UUID): void {
      this.ownedResources.add(`${resourceId}:${userId}`);
    },

    reset(): void {
      this.ownedResources = new Set();
    },
  };
}
