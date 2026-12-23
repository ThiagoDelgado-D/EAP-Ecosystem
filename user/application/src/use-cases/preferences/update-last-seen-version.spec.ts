import { faker } from "@faker-js/faker";
import { BaseError } from "domain-lib";
import { beforeEach, describe, expect, test } from "vitest";
import { UserNotFoundError } from "../../errors/user-not-found.js";
import { generateIntakeAnswers, generateUser } from "../../mocks/factories.js";
import { mockUserRepository } from "../../mocks/mock-user-repository.js";
import { updateLastSeenVersion } from "./update-last-seen-version.js";

describe("updateLastSeenVersion", () => {
  let userRepository: ReturnType<typeof mockUserRepository>;

  beforeEach(() => {
    userRepository = mockUserRepository();
  });

  test("should return UserNotFoundError when the learner does not exist", async () => {
    const result = await updateLastSeenVersion(
      { userRepository },
      { userId: faker.string.uuid(), lastSeenVersion: faker.system.semver() },
    );

    expect(result).toBeInstanceOf(UserNotFoundError);
  });

  test("should remember the first version a new learner sees", async () => {
    const newLearner = generateUser({ lastSeenVersion: null });
    await userRepository.save(newLearner);
    const installedVersion = faker.system.semver();

    const result = await updateLastSeenVersion(
      { userRepository },
      { userId: newLearner.id, lastSeenVersion: installedVersion },
    );
    if (result instanceof BaseError) throw result;

    expect(result.lastSeenVersion).toBe(installedVersion);
    const savedLearner = await userRepository.findById(newLearner.id);
    expect(savedLearner?.lastSeenVersion).toBe(installedVersion);
  });

  test("should replace the version a returning learner saw before", async () => {
    const [previousVersion, updatedVersion] = faker.helpers.uniqueArray(
      faker.system.semver,
      2,
    );
    const returningLearner = generateUser({ lastSeenVersion: previousVersion });
    await userRepository.save(returningLearner);

    await updateLastSeenVersion(
      { userRepository },
      { userId: returningLearner.id, lastSeenVersion: updatedVersion },
    );

    const savedLearner = await userRepository.findById(returningLearner.id);
    expect(savedLearner?.lastSeenVersion).toBe(updatedVersion);
  });

  test("should keep the learner's other preferences", async () => {
    const learner = generateUser({ intake: generateIntakeAnswers() });
    await userRepository.save(learner);

    await updateLastSeenVersion(
      { userRepository },
      { userId: learner.id, lastSeenVersion: faker.system.semver() },
    );

    const savedLearner = await userRepository.findById(learner.id);
    expect(savedLearner?.enabledModules).toEqual(learner.enabledModules);
    expect(savedLearner?.widgetConfig).toEqual(learner.widgetConfig);
    expect(savedLearner?.appearance).toEqual(learner.appearance);
    expect(savedLearner?.intake).toEqual(learner.intake);
  });
});
