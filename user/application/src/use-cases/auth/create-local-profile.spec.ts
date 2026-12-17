import { beforeEach, describe, expect, test } from "vitest";
import { faker } from "@faker-js/faker";
import { BaseError } from "domain-lib";
import { IdentityProvider } from "@user/domain";
import {
  localProfileDependencies,
  saveLocalProfile,
  type LocalProfileDependencies,
} from "../../mocks/local-profile.js";
import { InvalidProfileNameError } from "../../errors/invalid-profile-name.js";
import { LocalProfileAlreadyExistsError } from "../../errors/local-profile-already-exists.js";
import {
  createLocalProfile,
  PROFILE_NAME_MAX_LENGTH,
} from "./create-local-profile.js";

describe("createLocalProfile", () => {
  let dependencies: LocalProfileDependencies;

  const createdProfile = () => dependencies.userRepository.users[0];

  beforeEach(() => {
    dependencies = localProfileDependencies();
  });

  test("should create a profile with only a first name and no email", async () => {
    const firstName = "Ñandú";

    const result = await createLocalProfile(dependencies, { firstName });

    if (result instanceof BaseError) throw result;
    expect(createdProfile().firstName).toBe(firstName);
    expect(createdProfile().lastName).toBeNull();
    expect(createdProfile().email).toBeNull();
    expect(createdProfile().onboardingCompleted).toBe(false);
  });

  test("should give the profile a local identity whose subject is its own id", async () => {
    const firstName = faker.person.firstName();

    const result = await createLocalProfile(dependencies, { firstName });

    if (result instanceof BaseError) throw result;
    const localIdentity = await dependencies.identityRepository.findByProvider(
      IdentityProvider.LOCAL,
      createdProfile().id,
    );
    expect(localIdentity?.userId).toBe(createdProfile().id);
    expect(localIdentity?.verified).toBe(true);
  });

  test("should open the profile's first session right away", async () => {
    const firstName = faker.person.firstName();

    const result = await createLocalProfile(dependencies, { firstName });

    if (result instanceof BaseError) throw result;
    const session = await dependencies.sessionRepository.findByRefreshTokenHash(
      await dependencies.cryptoService.hashToken(result.refreshToken),
    );
    expect(session?.userId).toBe(createdProfile().id);
    expect(result.profileId).toBe(createdProfile().id);
  });

  test("should trim both names and keep a multi-word last name", async () => {
    const paddedName = {
      firstName: "  María José ",
      lastName: " de la Fuente  ",
    };

    const result = await createLocalProfile(dependencies, paddedName);

    if (result instanceof BaseError) throw result;
    expect(createdProfile().firstName).toBe("María José");
    expect(createdProfile().lastName).toBe("de la Fuente");
  });

  test("should store a blank last name as no last name", async () => {
    const blankLastName = { firstName: "Joël", lastName: "   " };

    const result = await createLocalProfile(dependencies, blankLastName);

    if (result instanceof BaseError) throw result;
    expect(createdProfile().lastName).toBeNull();
  });

  test("should refuse a first name that is only spaces", async () => {
    const blankFirstName = { firstName: "  \t " };

    const result = await createLocalProfile(dependencies, blankFirstName);

    expect(result).toBeInstanceOf(InvalidProfileNameError);
    expect(dependencies.userRepository.users).toHaveLength(0);
  });

  test("should refuse a name longer than the limit", async () => {
    const tooLongLastName = {
      firstName: faker.person.firstName(),
      lastName: faker.string.alpha(PROFILE_NAME_MAX_LENGTH + 1),
    };

    const result = await createLocalProfile(dependencies, tooLongLastName);

    expect(result).toBeInstanceOf(InvalidProfileNameError);
    expect(dependencies.userRepository.users).toHaveLength(0);
  });

  test("should refuse a second profile once one exists", async () => {
    const existingProfile = await saveLocalProfile(dependencies);
    const secondName = { firstName: faker.person.firstName() };

    const result = await createLocalProfile(dependencies, secondName);

    expect(result).toBeInstanceOf(LocalProfileAlreadyExistsError);
    expect(dependencies.userRepository.users).toEqual([existingProfile]);
    expect(dependencies.sessionRepository.sessions).toHaveLength(0);
  });
});
