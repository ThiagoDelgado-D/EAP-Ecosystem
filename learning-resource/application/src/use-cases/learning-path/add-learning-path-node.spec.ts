import { beforeEach, describe, expect, test } from "vitest";
import { InvalidDataError, isErrorResult, mockCryptoService, mockCurrentUser, type UUID } from "domain-lib";
import {
  NodeProgress,
  StubScope,
  type LearningPathNode,
} from "@learning-resource/domain";
import { generateLearningResource, seedLearningPath } from "../../mocks/factories.js";
import { mockLearningPathRepository } from "../../mocks/mock-learning-path-repository.js";
import { mockLearningResourceRepository } from "../../mocks/mock-learning-resource-repository.js";
import { addLearningPathNode } from "./add-learning-path-node.js";
import {
  LearningPathForbiddenError,
  LearningPathNotFoundError,
} from "../../errors/learning-path-errors.js";
import { LearningResourceNotFoundError } from "../../errors/learning-resource-not-found.js";

describe("addLearningPathNode", () => {
  let crypto: ReturnType<typeof mockCryptoService>;
  let learningPathRepository: ReturnType<typeof mockLearningPathRepository>;
  let learningResourceRepository: ReturnType<typeof mockLearningResourceRepository>;

  beforeEach(() => {
    crypto = mockCryptoService();
    learningPathRepository = mockLearningPathRepository();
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

  test("should return LearningPathNotFoundError when path does not exist", async () => {
    const currentUser = await mockCurrentUser(crypto);
    const pathId = await crypto.generateUUID();

    const result = await addLearningPathNode(
      { learningPathRepository, learningResourceRepository, cryptoService: crypto, currentUser },
      { pathId, title: "Goroutines and Channels" },
    );

    expect(result).toBeInstanceOf(LearningPathNotFoundError);
  });

  test("should return LearningPathForbiddenError when path belongs to another user", async () => {
    const currentUser = await mockCurrentUser(crypto);
    const otherUserId = await crypto.generateUUID();
    const path = seedLearningPath(learningPathRepository, { userId: otherUserId });

    const result = await addLearningPathNode(
      { learningPathRepository, learningResourceRepository, cryptoService: crypto, currentUser },
      { pathId: path.id, title: "Goroutines and Channels" },
    );

    expect(result).toBeInstanceOf(LearningPathForbiddenError);
  });

  test("should create a stub node with default progress and stubScope", async () => {
    const currentUser = await mockCurrentUser(crypto);
    const path = seedLearningPath(learningPathRepository, { userId: currentUser.id });

    const result = await addLearningPathNode(
      { learningPathRepository, learningResourceRepository, cryptoService: crypto, currentUser },
      { pathId: path.id, title: "Goroutines and Channels" },
    );

    if (result instanceof LearningPathNotFoundError) throw result;
    if (result instanceof LearningPathForbiddenError) throw result;
    if (result instanceof InvalidDataError) throw result;

    expect(result.title).toBe("Goroutines and Channels");
    expect(result.pathId).toBe(path.id);
    expect(result.progress).toBe(NodeProgress.PENDING);
    expect((result as LearningPathNode & { stubScope?: StubScope }).stubScope).toBe(StubScope.PATH_LOCAL);
    expect(result.learningResourceId).toBeUndefined();
  });

  test("should create a linked node when learningResourceId is provided", async () => {
    const currentUser = await mockCurrentUser(crypto);
    const path = seedLearningPath(learningPathRepository, { userId: currentUser.id });
    const ownedResource = await seedResourceOwnedBy(currentUser.id);

    const result = await addLearningPathNode(
      { learningPathRepository, learningResourceRepository, cryptoService: crypto, currentUser },
      { pathId: path.id, title: "Building REST APIs with net/http", learningResourceId: ownedResource.id },
    );

    if (isErrorResult(result)) throw result;

    expect(result.learningResourceId).toBe(ownedResource.id);
    expect(result.stubScope).toBeUndefined();
  });

  test("should return LearningResourceNotFoundError when the linked resource belongs to another user", async () => {
    const currentUser = await mockCurrentUser(crypto);
    const path = seedLearningPath(learningPathRepository, { userId: currentUser.id });
    const anotherLearnerId = await crypto.generateUUID();
    const foreignResource = await seedResourceOwnedBy(anotherLearnerId);

    const result = await addLearningPathNode(
      { learningPathRepository, learningResourceRepository, cryptoService: crypto, currentUser },
      { pathId: path.id, title: "Concurrency Patterns in Practice", learningResourceId: foreignResource.id },
    );

    expect(result).toBeInstanceOf(LearningResourceNotFoundError);
    expect(learningPathRepository.nodes).toHaveLength(0);
  });

  test("should return LearningResourceNotFoundError when the linked resource does not exist", async () => {
    const currentUser = await mockCurrentUser(crypto);
    const path = seedLearningPath(learningPathRepository, { userId: currentUser.id });
    const missingResourceId = await crypto.generateUUID();

    const result = await addLearningPathNode(
      { learningPathRepository, learningResourceRepository, cryptoService: crypto, currentUser },
      { pathId: path.id, title: "Profiling with pprof", learningResourceId: missingResourceId },
    );

    expect(result).toBeInstanceOf(LearningResourceNotFoundError);
    expect(learningPathRepository.nodes).toHaveLength(0);
  });

  test("should respect explicit stubScope and progress when provided", async () => {
    const currentUser = await mockCurrentUser(crypto);
    const path = seedLearningPath(learningPathRepository, { userId: currentUser.id });

    const result = await addLearningPathNode(
      { learningPathRepository, learningResourceRepository, cryptoService: crypto, currentUser },
      {
        pathId: path.id,
        title: "Error Handling Patterns in Go",
        stubScope: StubScope.CATALOG,
        progress: NodeProgress.IN_PROGRESS,
        order: 1,
      },
    );

    if (result instanceof LearningPathNotFoundError) throw result;
    if (result instanceof LearningPathForbiddenError) throw result;
    if (result instanceof InvalidDataError) throw result;

    expect((result as LearningPathNode & { stubScope?: StubScope }).stubScope).toBe(StubScope.CATALOG);
    expect(result.progress).toBe(NodeProgress.IN_PROGRESS);
    expect(result.order).toBe(1);
  });

  test("should persist the node in the repository", async () => {
    const currentUser = await mockCurrentUser(crypto);
    const path = seedLearningPath(learningPathRepository, { userId: currentUser.id });

    await addLearningPathNode(
      { learningPathRepository, learningResourceRepository, cryptoService: crypto, currentUser },
      { pathId: path.id, title: "Interfaces and Composition" },
    );

    expect(learningPathRepository.nodes).toHaveLength(1);
    expect(learningPathRepository.nodes[0]?.title).toBe("Interfaces and Composition");
  });

  test("should return InvalidDataError when pathId is not a valid UUID", async () => {
    const currentUser = await mockCurrentUser(crypto);

    const result = await addLearningPathNode(
      { learningPathRepository, learningResourceRepository, cryptoService: crypto, currentUser },
      { pathId: "not-a-uuid" as any, title: "Goroutines and Channels" },
    );

    expect(result).toBeInstanceOf(InvalidDataError);
  });

  test("should return InvalidDataError when title is missing", async () => {
    const currentUser = await mockCurrentUser(crypto);
    const pathId = await crypto.generateUUID();

    const result = await addLearningPathNode(
      { learningPathRepository, learningResourceRepository, cryptoService: crypto, currentUser },
      { pathId, title: "" as any },
    );

    expect(result).toBeInstanceOf(InvalidDataError);
  });
});
