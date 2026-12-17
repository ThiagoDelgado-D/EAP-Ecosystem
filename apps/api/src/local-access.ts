import type { INestApplication } from "@nestjs/common";
import type {
  IIdentityRepository,
  ISessionRepository,
  IUserRepository,
} from "@user/domain";
import {
  createLocalProfile,
  InvalidProfileNameError,
  LocalProfileAlreadyExistsError,
  LocalProfileNotFoundError,
  openLocalSession,
  type LocalSession,
} from "@user/application";
import type { CryptoService } from "domain-lib";
import type {
  LocalAccessAnswer,
  LocalProfileName,
  ShellMessage,
} from "desktop-channel";

type LocalAccessRequest = Extract<
  ShellMessage,
  { type: "session-request" | "create-profile" }
>;

export interface LocalAccess {
  openSession(): ReturnType<typeof openLocalSession>;
  createProfile(
    profile: LocalProfileName,
  ): ReturnType<typeof createLocalProfile>;
}

export const isLocalAccessRequest = (
  message: ShellMessage,
): message is LocalAccessRequest =>
  message.type === "session-request" || message.type === "create-profile";

export const localAccessFrom = (app: INestApplication): LocalAccess => {
  const dependencies = {
    userRepository: app.get<IUserRepository>("IUserRepository"),
    identityRepository: app.get<IIdentityRepository>("IIdentityRepository"),
    sessionRepository: app.get<ISessionRepository>("ISessionRepository"),
    cryptoService: app.get<CryptoService>("ICryptoService"),
  };
  return {
    openSession: () => openLocalSession(dependencies),
    createProfile: (profile) => createLocalProfile(dependencies, profile),
  };
};

const sessionAnswer = ({
  refreshToken,
  profileId,
}: LocalSession): LocalAccessAnswer => ({
  type: "session",
  refreshToken,
  profileId,
});

const answerCreateProfile = async (
  localAccess: LocalAccess,
  profile: LocalProfileName,
): Promise<LocalAccessAnswer> => {
  const result = await localAccess.createProfile(profile);
  if (result instanceof LocalProfileAlreadyExistsError) {
    return { type: "profile-refused", reason: "profile-exists" };
  }
  if (result instanceof InvalidProfileNameError) {
    return { type: "profile-refused", reason: "invalid-name" };
  }
  return sessionAnswer(result);
};

const answerSessionRequest = async (
  localAccess: LocalAccess,
): Promise<LocalAccessAnswer> => {
  const result = await localAccess.openSession();
  if (result instanceof LocalProfileNotFoundError)
    return { type: "no-profile" };
  return sessionAnswer(result);
};

export const answerLocalAccess = async (
  request: LocalAccessRequest,
  localAccess: LocalAccess,
): Promise<LocalAccessAnswer> => {
  try {
    if (request.type === "create-profile") {
      return await answerCreateProfile(localAccess, request.profile);
    }
    return await answerSessionRequest(localAccess);
  } catch (error: unknown) {
    const reason = error instanceof Error ? error.message : String(error);
    return { type: "local-access-failed", reason };
  }
};
