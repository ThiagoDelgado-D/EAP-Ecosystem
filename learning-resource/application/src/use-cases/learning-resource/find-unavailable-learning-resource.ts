import type { CurrentUser, UUID } from "domain-lib";
import type { ILearningResourceRepository } from "@learning-resource/domain";
import { LearningResourceNotFoundError } from "../../errors/index.js";

export const findUnavailableLearningResource = async (
  learningResourceRepository: ILearningResourceRepository,
  resourceId: UUID,
  currentUser: CurrentUser,
): Promise<LearningResourceNotFoundError | undefined> => {
  const resource = await learningResourceRepository.findById(resourceId);
  if (resource?.userId !== currentUser.id) {
    return new LearningResourceNotFoundError();
  }
  return undefined;
};
