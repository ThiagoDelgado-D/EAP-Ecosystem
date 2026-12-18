import { beforeEach, describe, expect, test } from "vitest";
import { generateResourceType, mockResourceTypeRepository } from "../../mocks/index.js";
import { mockCryptoService } from "domain-lib";
import { getResourceTypes } from "./get-resource-types.js";

describe("getResourceTypes", () => {
  let cryptoService: ReturnType<typeof mockCryptoService>;
  let resourceTypeRepository: ReturnType<typeof mockResourceTypeRepository>;

  beforeEach(() => {
    cryptoService = mockCryptoService();
    resourceTypeRepository = mockResourceTypeRepository([]);
  });

  test("Should return empty array when no resource types exist", async () => {
    const result = await getResourceTypes({ resourceTypeRepository });

    expect(result.resourceTypes).toEqual([]);
    expect(result.total).toBe(0);
  });

  test("Should return all resource types with correct total", async () => {
    const type1Id = await cryptoService.generateUUID();
    const type2Id = await cryptoService.generateUUID();

    const type1 = generateResourceType({
      id: type1Id,
      code: "video",
      displayName: "Video",
      isActive: true,
    });

    const type2 = generateResourceType({
      id: type2Id,
      code: "article",
      displayName: "Article",
      isActive: true,
    });

    resourceTypeRepository = mockResourceTypeRepository([type1, type2]);

    const result = await getResourceTypes({ resourceTypeRepository });

    expect(result.total).toBe(2);
    expect(result.resourceTypes).toHaveLength(2);
    expect(result.resourceTypes[0].code).toBe("video");
    expect(result.resourceTypes[1].code).toBe("article");
  });

  test("Should return resource types with all their fields", async () => {
    const typeId = await cryptoService.generateUUID();

    const resourceType = generateResourceType({
      id: typeId,
      code: "course",
      displayName: "Course",
      isActive: true,
    });

    resourceTypeRepository = mockResourceTypeRepository([resourceType]);

    const result = await getResourceTypes({ resourceTypeRepository });

    expect(result.resourceTypes[0]).toMatchObject({
      code: "course",
      displayName: "Course",
      isActive: true,
    });
  });

  test("Should return resource type with undefined isActive", async () => {
    const typeId = await cryptoService.generateUUID();

    const resourceType = generateResourceType({
      id: typeId,
      code: "book",
      displayName: "Book",
      isActive: undefined,
    });

    resourceTypeRepository = mockResourceTypeRepository([resourceType]);

    const result = await getResourceTypes({ resourceTypeRepository });

    expect(result.resourceTypes[0].isActive).toBeUndefined();
  });
});
