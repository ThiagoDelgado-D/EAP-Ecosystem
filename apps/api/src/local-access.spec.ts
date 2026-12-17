import { faker } from "@faker-js/faker";
import {
  createLocalProfile,
  localProfileDependencies,
  openLocalSession,
  saveLocalProfile,
  type LocalProfileDependencies,
} from "@user/application";
import { answerLocalAccess, type LocalAccess } from "./local-access.js";

describe("answerLocalAccess", () => {
  let dependencies: LocalProfileDependencies;
  let localAccess: LocalAccess;

  beforeEach(() => {
    dependencies = localProfileDependencies();
    localAccess = {
      openSession: () => openLocalSession(dependencies),
      createProfile: (profile) => createLocalProfile(dependencies, profile),
    };
  });

  it("should tell the shell there is no profile on the first launch", async () => {
    const answer = await answerLocalAccess(
      { type: "session-request" },
      localAccess,
    );

    expect(answer).toEqual({ type: "no-profile" });
  });

  it("should hand the shell a refresh token and the profile's id once the profile exists", async () => {
    const localProfile = await saveLocalProfile(dependencies);

    const answer = await answerLocalAccess(
      { type: "session-request" },
      localAccess,
    );

    expect(answer).toEqual({
      type: "session",
      refreshToken: expect.any(String),
      profileId: localProfile.id,
    });
  });

  it("should create the profile and hand over its first session", async () => {
    const profile = { firstName: "Zoë", lastName: "Peña" };

    const answer = await answerLocalAccess(
      { type: "create-profile", profile },
      localAccess,
    );

    expect(answer).toEqual({
      type: "session",
      refreshToken: expect.any(String),
      profileId: dependencies.userRepository.users[0].id,
    });
    expect(dependencies.userRepository.users[0].lastName).toBe(
      profile.lastName,
    );
  });

  it("should refuse a second profile", async () => {
    await saveLocalProfile(dependencies);
    const profile = { firstName: faker.person.firstName() };

    const answer = await answerLocalAccess(
      { type: "create-profile", profile },
      localAccess,
    );

    expect(answer).toEqual({
      type: "profile-refused",
      reason: "profile-exists",
    });
  });

  it("should refuse a blank first name", async () => {
    const profile = { firstName: "   " };

    const answer = await answerLocalAccess(
      { type: "create-profile", profile },
      localAccess,
    );

    expect(answer).toEqual({ type: "profile-refused", reason: "invalid-name" });
  });

  it("should report a failure instead of leaving the shell waiting", async () => {
    const databaseFailure = new Error(
      `database is locked ${faker.string.hexadecimal({ length: 6 })}`,
    );
    localAccess = {
      openSession: () => Promise.reject(databaseFailure),
      createProfile: () => Promise.reject(databaseFailure),
    };

    const answer = await answerLocalAccess(
      { type: "session-request" },
      localAccess,
    );

    expect(answer).toEqual({
      type: "local-access-failed",
      reason: databaseFailure.message,
    });
  });
});
