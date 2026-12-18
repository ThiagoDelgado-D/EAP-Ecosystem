import { beforeEach, describe, expect, test } from "vitest";
import { generateLearningResource, mockLearningResourceRepository } from "../../mocks/index.js";
import { mockCryptoService, mockCurrentUser, type CurrentUser, type UUID } from "domain-lib";
import {
  DifficultyType,
  EnergyLevelType,
  ResourceStatusType,
} from "@learning-resource/domain";
import { listFormattedResourcesLearning } from "./list-resource.js";

describe("listFormattedResourcesLearning", () => {
  let cryptoService: ReturnType<typeof mockCryptoService>;
  let learningResourceRepository: ReturnType<
    typeof mockLearningResourceRepository
  >;
  let resourceTypeId: UUID;
  let currentUser: CurrentUser;

  beforeEach(async () => {
    cryptoService = mockCryptoService();
    learningResourceRepository = mockLearningResourceRepository([]);
    resourceTypeId = await cryptoService.generateUUID();
    currentUser = await mockCurrentUser(cryptoService);
  });

  test("Should return an empty array when no resources exist", async () => {
    const result = await listFormattedResourcesLearning(
      { learningResourceRepository, currentUser },
    );

    expect(result.resources).toEqual([]);
  });

  test("Should successfully return the formatted resource list", async () => {
    const resourceId1 = await cryptoService.generateUUID();
    const resourceId2 = await cryptoService.generateUUID();
    const resourceId3 = await cryptoService.generateUUID();

    await learningResourceRepository.save(
      generateLearningResource({
        id: resourceId1,
        userId: currentUser.id,
        title: "Clean Architecture Course",
        difficulty: DifficultyType.MEDIUM,
        energyLevel: EnergyLevelType.MEDIUM,
        status: ResourceStatusType.IN_PROGRESS,
        topicIds: [],
        typeId: resourceTypeId,
      }),
    );

    await learningResourceRepository.save(
      generateLearningResource({
        id: resourceId2,
        userId: currentUser.id,
        title: "Advanced TypeScript",
        difficulty: DifficultyType.HIGH,
        energyLevel: EnergyLevelType.HIGH,
        status: ResourceStatusType.PENDING,
        topicIds: [],
        typeId: resourceTypeId,
      }),
    );

    await learningResourceRepository.save(
      generateLearningResource({
        id: resourceId3,
        userId: currentUser.id,
        title: "Intro to Testing",
        difficulty: DifficultyType.LOW,
        energyLevel: EnergyLevelType.LOW,
        status: ResourceStatusType.COMPLETED,
        topicIds: [],
        typeId: resourceTypeId,
      }),
    );

    const result = await listFormattedResourcesLearning(
      { learningResourceRepository, currentUser },
    );

    expect(result.resources.length).toBe(3);

    expect(result.resources).toMatchObject([
      {
        id: resourceId1,
        title: "Clean Architecture Course",
        difficulty: DifficultyType.MEDIUM,
        energyLevel: EnergyLevelType.MEDIUM,
        status: ResourceStatusType.IN_PROGRESS,
        typeId: resourceTypeId,
        topicIds: [],
      },
      {
        id: resourceId2,
        title: "Advanced TypeScript",
        difficulty: DifficultyType.HIGH,
        energyLevel: EnergyLevelType.HIGH,
        status: ResourceStatusType.PENDING,
        typeId: resourceTypeId,
        topicIds: [],
      },
      {
        id: resourceId3,
        title: "Intro to Testing",
        difficulty: DifficultyType.LOW,
        energyLevel: EnergyLevelType.LOW,
        status: ResourceStatusType.COMPLETED,
        typeId: resourceTypeId,
        topicIds: [],
      },
    ]);
  });
});
