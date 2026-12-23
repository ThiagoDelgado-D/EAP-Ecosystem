import {
  DEFAULT_APPEARANCE,
  DEFAULT_ENABLED_MODULES,
  IdentityProvider,
  type Identity,
  type User,
} from "@user/domain";
import { InvalidProfileNameError } from "../../errors/invalid-profile-name.js";
import { LocalProfileAlreadyExistsError } from "../../errors/local-profile-already-exists.js";
import {
  startLocalSession,
  type LocalSession,
  type OpenLocalSessionDependencies,
} from "./open-local-session.js";

export const PROFILE_NAME_MAX_LENGTH = 100;

export type CreateLocalProfileDependencies = OpenLocalSessionDependencies;

export interface CreateLocalProfileRequestModel {
  firstName: string;
  lastName?: string | null;
}

const isValidName = (name: string): boolean =>
  name.length > 0 && name.length <= PROFILE_NAME_MAX_LENGTH;

export const createLocalProfile = async (
  dependencies: CreateLocalProfileDependencies,
  request: CreateLocalProfileRequestModel,
): Promise<
  LocalSession | LocalProfileAlreadyExistsError | InvalidProfileNameError
> => {
  const { userRepository, identityRepository, cryptoService } = dependencies;

  const firstName = request.firstName.trim();
  if (!isValidName(firstName)) return new InvalidProfileNameError();

  const lastName = request.lastName?.trim() || null;
  if (lastName && !isValidName(lastName)) return new InvalidProfileNameError();

  const existingIdentity = await identityRepository.findOneByProvider(
    IdentityProvider.LOCAL,
  );
  if (existingIdentity) return new LocalProfileAlreadyExistsError();

  const now = new Date();
  const profile: User = {
    id: await cryptoService.generateUUID(),
    email: null,
    firstName,
    lastName,
    userName: null,
    enabled: true,
    onboardingCompleted: false,
    enabledModules: [...DEFAULT_ENABLED_MODULES],
    widgetConfig: [],
    appearance: { ...DEFAULT_APPEARANCE },
    intake: null,
    lastSeenVersion: null,
    createdAt: now,
    updatedAt: now,
  };
  await userRepository.save(profile);

  const localIdentity: Identity = {
    id: await cryptoService.generateUUID(),
    userId: profile.id,
    provider: IdentityProvider.LOCAL,
    providerSubject: profile.id,
    verified: true,
    createdAt: now,
    updatedAt: now,
  };
  await identityRepository.save(localIdentity);

  return startLocalSession(dependencies, profile.id);
};
