import { beforeEach, describe, expect, test } from "vitest";
import { mockCryptoService, mockCurrentUser } from "domain-lib";
import { mockLearningPathRepository, seedLearningPath } from "../../mocks/index.js";
import { listLearningPaths } from "./list-learning-paths.js";

describe("listLearningPaths", () => {
  let crypto: ReturnType<typeof mockCryptoService>;
  let learningPathRepository: ReturnType<typeof mockLearningPathRepository>;

  beforeEach(() => {
    crypto = mockCryptoService();
    learningPathRepository = mockLearningPathRepository();
  });

  test("should return empty array when user has no paths", async () => {
    const currentUser = await mockCurrentUser(crypto);

    const result = await listLearningPaths({ learningPathRepository, currentUser });

    expect(Array.isArray(result)).toBe(true);
    expect(result).toHaveLength(0);
  });

  test("should return only paths belonging to the requesting user", async () => {
    const currentUser = await mockCurrentUser(crypto);
    const otherUserId = await crypto.generateUUID();

    const userPath = seedLearningPath(learningPathRepository, {
      userId: currentUser.id,
      title: "React and the Ecosystem",
    });
    seedLearningPath(learningPathRepository, {
      userId: otherUserId,
      title: "DevOps Roadmap",
    });

    const result = await listLearningPaths({ learningPathRepository, currentUser });

    expect(result).toHaveLength(1);
    expect(result[0]!.id).toBe(userPath.id);
  });
});
