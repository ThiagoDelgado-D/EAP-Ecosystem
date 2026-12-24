import { beforeEach, describe, expect, test } from "vitest";
import { mockCryptoService, mockCurrentUser, type UUID } from "domain-lib";
import { generateLearningResource } from "../../mocks/factories.js";
import { mockLearningResourceRepository } from "../../mocks/mock-learning-resource-repository.js";
import { LearningResourceNotFoundError } from "../../errors/learning-resource-not-found.js";
import { findUnavailableLearningResource } from "./find-unavailable-learning-resource.js";

describe("findUnavailableLearningResource", () => {
  let crypto: ReturnType<typeof mockCryptoService>;
  let learningResourceRepository: ReturnType<typeof mockLearningResourceRepository>;

  beforeEach(() => {
    crypto = mockCryptoService();
    learningResourceRepository = mockLearningResourceRepository();
  });

  async function seedResourceOwnedBy(userId: UUID) {
    const resource = generateLearningResource({
      id: await crypto.generateUUID(),
      typeId: await crypto.generateUUID(),
      userId,
    });
    await learningResourceRepository.save(resource);
    return resource;
  }

  test("should return nothing when the resource belongs to the current user", async () => {
    const currentUser = await mockCurrentUser(crypto);
    const ownedResource = await seedResourceOwnedBy(currentUser.id);

    const result = await findUnavailableLearningResource(
      learningResourceRepository,
      ownedResource.id,
      currentUser,
    );

    expect(result).toBeUndefined();
  });

  test("should return LearningResourceNotFoundError when the resource belongs to another user", async () => {
    const currentUser = await mockCurrentUser(crypto);
    const anotherLearnerId = await crypto.generateUUID();
    const foreignResource = await seedResourceOwnedBy(anotherLearnerId);

    const result = await findUnavailableLearningResource(
      learningResourceRepository,
      foreignResource.id,
      currentUser,
    );

    expect(result).toBeInstanceOf(LearningResourceNotFoundError);
  });

  test("should return LearningResourceNotFoundError when the resource does not exist", async () => {
    const currentUser = await mockCurrentUser(crypto);
    const missingResourceId = await crypto.generateUUID();

    const result = await findUnavailableLearningResource(
      learningResourceRepository,
      missingResourceId,
      currentUser,
    );

    expect(result).toBeInstanceOf(LearningResourceNotFoundError);
  });
});
