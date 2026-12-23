import { faker } from "@faker-js/faker";
import { BaseError } from "domain-lib";
import { beforeEach, describe, expect, test } from "vitest";
import { UserNotFoundError } from "../../errors/user-not-found.js";
import { generateUser } from "../../mocks/factories.js";
import { mockUserRepository } from "../../mocks/mock-user-repository.js";
import { getLastSeenVersion } from "./get-last-seen-version.js";

describe("getLastSeenVersion", () => {
  let userRepository: ReturnType<typeof mockUserRepository>;

  beforeEach(() => {
    userRepository = mockUserRepository();
  });

  test("should return UserNotFoundError when the learner does not exist", async () => {
    const result = await getLastSeenVersion(
      { userRepository },
      { userId: faker.string.uuid() },
    );

    expect(result).toBeInstanceOf(UserNotFoundError);
  });

  test("should answer no version for a learner who never saw one", async () => {
    const newLearner = generateUser({ lastSeenVersion: null });
    await userRepository.save(newLearner);

    const result = await getLastSeenVersion(
      { userRepository },
      { userId: newLearner.id },
    );
    if (result instanceof BaseError) throw result;

    expect(result.lastSeenVersion).toBeNull();
  });

  test("should answer the version the learner last saw", async () => {
    const seenVersion = faker.system.semver();
    const returningLearner = generateUser({ lastSeenVersion: seenVersion });
    await userRepository.save(returningLearner);

    const result = await getLastSeenVersion(
      { userRepository },
      { userId: returningLearner.id },
    );
    if (result instanceof BaseError) throw result;

    expect(result.lastSeenVersion).toBe(seenVersion);
  });
});
