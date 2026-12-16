import { mockCryptoService } from "domain-lib";
import type { User } from "@user/domain";
import { generateLocalIdentity, generateLocalProfile } from "./factories.js";
import { mockIdentityRepository } from "./mock-identity-repository.js";
import { mockSessionRepository } from "./mock-session-repository.js";
import { mockUserRepository } from "./mock-user-repository.js";

export const localProfileDependencies = () => ({
  userRepository: mockUserRepository(),
  identityRepository: mockIdentityRepository(),
  sessionRepository: mockSessionRepository(),
  cryptoService: mockCryptoService(),
});

export type LocalProfileDependencies = ReturnType<
  typeof localProfileDependencies
>;

export const saveLocalProfile = async (
  { userRepository, identityRepository }: LocalProfileDependencies,
  localProfile: User = generateLocalProfile(),
): Promise<User> => {
  await userRepository.save(localProfile);
  await identityRepository.save(generateLocalIdentity(localProfile));
  return localProfile;
};
