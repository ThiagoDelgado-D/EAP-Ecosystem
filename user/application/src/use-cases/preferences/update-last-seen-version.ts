import type { IUserRepository } from "@user/domain";
import { UserNotFoundError } from "../../errors/user-not-found.js";
import type { LastSeenVersionResponse } from "./get-last-seen-version.js";

export interface UpdateLastSeenVersionDependencies {
  userRepository: IUserRepository;
}

export interface UpdateLastSeenVersionRequest {
  userId: string;
  lastSeenVersion: string;
}

export const updateLastSeenVersion = async (
  { userRepository }: UpdateLastSeenVersionDependencies,
  request: UpdateLastSeenVersionRequest,
): Promise<LastSeenVersionResponse | UserNotFoundError> => {
  const user = await userRepository.findById(request.userId);
  if (!user) return new UserNotFoundError();

  await userRepository.update({
    ...user,
    lastSeenVersion: request.lastSeenVersion,
    updatedAt: new Date(),
  });

  return { lastSeenVersion: request.lastSeenVersion };
};
