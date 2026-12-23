import type { IUserRepository } from "@user/domain";
import { UserNotFoundError } from "../../errors/user-not-found.js";

export interface GetLastSeenVersionDependencies {
  userRepository: IUserRepository;
}

export interface GetLastSeenVersionRequest {
  userId: string;
}

export interface LastSeenVersionResponse {
  lastSeenVersion: string | null;
}

export const getLastSeenVersion = async (
  { userRepository }: GetLastSeenVersionDependencies,
  request: GetLastSeenVersionRequest,
): Promise<LastSeenVersionResponse | UserNotFoundError> => {
  const user = await userRepository.findById(request.userId);
  if (!user) return new UserNotFoundError();

  return { lastSeenVersion: user.lastSeenVersion };
};
