import { beforeEach, describe, expect, test } from "vitest";
import { BaseError } from "domain-lib";
import { generateLocalProfile, generateUser } from "../../mocks/factories.js";
import {
  localProfileDependencies,
  saveLocalProfile,
  type LocalProfileDependencies,
} from "../../mocks/local-profile.js";
import { LocalProfileNotFoundError } from "../../errors/local-profile-not-found.js";
import { openLocalSession } from "./open-local-session.js";

describe("openLocalSession", () => {
  let dependencies: LocalProfileDependencies;

  const sessionFor = async (refreshToken: string) =>
    dependencies.sessionRepository.findByRefreshTokenHash(
      await dependencies.cryptoService.hashToken(refreshToken),
    );

  beforeEach(() => {
    dependencies = localProfileDependencies();
  });

  test("should open a session for the local profile whose refresh token finds it", async () => {
    const localProfile = await saveLocalProfile(dependencies);

    const result = await openLocalSession(dependencies);

    if (result instanceof BaseError) throw result;
    expect((await sessionFor(result.refreshToken))?.userId).toBe(
      localProfile.id,
    );
  });

  test("should name the profile whose session it opened", async () => {
    const localProfile = await saveLocalProfile(dependencies);

    const result = await openLocalSession(dependencies);

    if (result instanceof BaseError) throw result;
    expect(result.profileId).toBe(localProfile.id);
  });

  test("should revoke the previous launch's session when it opens a new one", async () => {
    const localProfile = await saveLocalProfile(dependencies);
    const previousLaunch = await openLocalSession(dependencies);
    if (previousLaunch instanceof BaseError) throw previousLaunch;

    await openLocalSession(dependencies);

    expect(
      (await sessionFor(previousLaunch.refreshToken))?.revokedAt,
    ).toBeInstanceOf(Date);
    expect(
      await dependencies.sessionRepository.findActiveByUserId(localProfile.id),
    ).toHaveLength(1);
  });

  test("should report no profile when none was created yet", async () => {
    const result = await openLocalSession(dependencies);

    expect(result).toBeInstanceOf(LocalProfileNotFoundError);
    expect(dependencies.sessionRepository.sessions).toHaveLength(0);
  });

  test("should ignore a learner who signed in another way", async () => {
    await dependencies.userRepository.save(generateUser());

    const result = await openLocalSession(dependencies);

    expect(result).toBeInstanceOf(LocalProfileNotFoundError);
  });

  test("should open no session for a disabled profile", async () => {
    await saveLocalProfile(
      dependencies,
      generateLocalProfile({ enabled: false }),
    );

    const result = await openLocalSession(dependencies);

    expect(result).toBeInstanceOf(LocalProfileNotFoundError);
    expect(dependencies.sessionRepository.sessions).toHaveLength(0);
  });
});
