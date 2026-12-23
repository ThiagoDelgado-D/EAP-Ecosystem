import { faker } from "@faker-js/faker";
import {
  DEFAULT_APPEARANCE,
  DEFAULT_ENABLED_MODULES,
  IdentityProvider,
  IntakeGoal,
  StudyStyle,
  WEEKLY_GOAL_MINUTES_RANGE,
  type Identity,
  type IntakeAnswers,
  type Session,
  type SignInChallenge,
  type User,
} from "@user/domain";
import type { UUID } from "domain-lib";
import type { RefreshTokenRotationConfig } from "../use-cases/auth/refresh-session.js";

const SIGN_IN_CODE_LENGTH = 6;
const SIGN_IN_CHALLENGE_TTL_MS = 10 * 60 * 1000;
const REFRESH_SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export const generateEmail = (): string => faker.internet.email().toLowerCase();

export const generateDistinctEmails = (count: number): string[] =>
  faker.helpers.uniqueArray(generateEmail, count);

export const generateMalformedEmail = (): string => faker.lorem.word();

export const generateRefreshTokenRotationConfig =
  (): RefreshTokenRotationConfig => ({
    secret: faker.string.alphanumeric(64),
    graceSeconds: faker.number.int({ min: 10, max: 60 }),
  });

export const generateSignInCode = (): string =>
  faker.string.numeric(SIGN_IN_CODE_LENGTH);

export const generateSignInChallenge = (
  opts?: Partial<SignInChallenge>,
): SignInChallenge => {
  const createdAt = opts?.createdAt ?? faker.date.recent();
  return {
    id: faker.string.uuid() as UUID,
    email: generateEmail(),
    codeHash: faker.string.alphanumeric(60),
    expiresAt: new Date(createdAt.getTime() + SIGN_IN_CHALLENGE_TTL_MS),
    attempts: 0,
    consumed: false,
    createdAt,
    ...opts,
  };
};

export const generateUser = (opts?: Partial<User>): User => ({
  id: faker.string.uuid() as UUID,
  email: generateEmail(),
  firstName: faker.person.firstName(),
  lastName: faker.person.lastName(),
  userName: null,
  enabled: true,
  onboardingCompleted: true,
  enabledModules: [...DEFAULT_ENABLED_MODULES],
  widgetConfig: [],
  appearance: { ...DEFAULT_APPEARANCE },
  intake: null,
  lastSeenVersion: null,
  createdAt: faker.date.recent(),
  updatedAt: faker.date.recent(),
  ...opts,
});

export const generateLocalProfile = (opts?: Partial<User>): User =>
  generateUser({ email: null, lastName: null, ...opts });

export const generateLocalIdentity = (profile: User): Identity => ({
  id: faker.string.uuid() as UUID,
  userId: profile.id,
  provider: IdentityProvider.LOCAL,
  providerSubject: profile.id,
  verified: true,
  createdAt: new Date(),
  updatedAt: new Date(),
});

export const generateIdentity = (opts?: Partial<Identity>): Identity => ({
  id: faker.string.uuid() as UUID,
  userId: faker.string.uuid() as UUID,
  provider: IdentityProvider.MAGIC_LINK,
  providerSubject: generateEmail(),
  verified: true,
  createdAt: new Date(),
  updatedAt: new Date(),
  ...opts,
});

export const generateAuthSession = (opts?: Partial<Session>): Session => ({
  id: faker.string.uuid() as UUID,
  userId: faker.string.uuid() as UUID,
  refreshTokenHash: faker.string.hexadecimal({ length: 64, prefix: "" }),
  expiresAt: new Date(Date.now() + REFRESH_SESSION_TTL_MS),
  revokedAt: null,
  userAgent: null,
  ipAddress: null,
  createdAt: new Date(),
  ...opts,
});

export const generateIntakeAnswers = (): IntakeAnswers => ({
  goals: faker.helpers.arrayElements(Object.values(IntakeGoal), { min: 1, max: 3 }),
  studyStyle: faker.helpers.arrayElement(Object.values(StudyStyle)),
});

export const generateWeeklyGoalMinutes = (): number =>
  faker.number.int({ min: WEEKLY_GOAL_MINUTES_RANGE.MIN, max: WEEKLY_GOAL_MINUTES_RANGE.MAX });
