import {
  IdentityProvider,
  type IIdentityRepository,
  type ISessionRepository,
  type IUserRepository,
  type Session,
} from "@user/domain";
import type { CryptoService } from "domain-lib";
import { LocalProfileNotFoundError } from "../../errors/local-profile-not-found.js";

const LOCAL_SESSION_LIFETIME_MS = 30 * 24 * 60 * 60 * 1000;

export interface OpenLocalSessionDependencies {
  userRepository: IUserRepository;
  identityRepository: IIdentityRepository;
  sessionRepository: ISessionRepository;
  cryptoService: CryptoService;
}

export interface LocalSession {
  refreshToken: string;
  profileId: string;
}

export const startLocalSession = async (
  {
    sessionRepository,
    cryptoService,
  }: Pick<OpenLocalSessionDependencies, "sessionRepository" | "cryptoService">,
  profileId: string,
): Promise<LocalSession> => {
  await sessionRepository.revokeAllByUserId(profileId);

  const refreshToken = await cryptoService.generateRandomToken();
  const session: Session = {
    id: await cryptoService.generateUUID(),
    userId: profileId,
    refreshTokenHash: await cryptoService.hashToken(refreshToken),
    expiresAt: new Date(Date.now() + LOCAL_SESSION_LIFETIME_MS),
    revokedAt: null,
    userAgent: null,
    ipAddress: null,
    createdAt: new Date(),
  };
  await sessionRepository.save(session);

  return { refreshToken, profileId };
};

export const openLocalSession = async (
  dependencies: OpenLocalSessionDependencies,
): Promise<LocalSession | LocalProfileNotFoundError> => {
  const localIdentity = await dependencies.identityRepository.findOneByProvider(
    IdentityProvider.LOCAL,
  );
  if (!localIdentity) return new LocalProfileNotFoundError();

  const profile = await dependencies.userRepository.findById(
    localIdentity.userId,
  );
  if (!profile?.enabled) return new LocalProfileNotFoundError();

  return startLocalSession(dependencies, profile.id);
};
