import {
  createValidationSchema,
  optionalString,
  positiveNumber,
  ValidationError,
  InvalidDataError,
  type CryptoService,
  type CurrentUser,
} from "domain-lib";
import type {
  ISessionRepository,
  LearningPathMembershipPort,
  LearningResourceOwnershipPort,
  Session,
} from "@pomodoro/domain";
import { SessionAlreadyActiveError } from "../../errors/session-already-active.js";
import { AmbiguousPathTargetError } from "../../errors/ambiguous-path-target.js";
import { SegmentTargetForbiddenError } from "../../errors/segment-target-forbidden.js";
import {
  resolveSegmentTarget,
  type SegmentTargetInput,
} from "./resolve-segment-target.js";

export interface StartSessionDependencies {
  sessionRepository: ISessionRepository;
  cryptoService: CryptoService;
  learningPathMembershipPort: LearningPathMembershipPort;
  learningResourceOwnershipPort: LearningResourceOwnershipPort;
  currentUser: CurrentUser;
}

export interface StartSessionRequestModel {
  plannedMin: number;
  intent?: string;
  target: SegmentTargetInput;
}

const startSessionSchema = createValidationSchema<
  Pick<StartSessionRequestModel, "plannedMin" | "intent">
>({
  plannedMin: positiveNumber("PlannedMin", { integer: true }),
  intent: optionalString("Intent", { maxLength: 500 }),
});

export const startSession = async (
  {
    sessionRepository,
    cryptoService,
    learningPathMembershipPort,
    learningResourceOwnershipPort,
    currentUser,
  }: StartSessionDependencies,
  request: StartSessionRequestModel,
): Promise<
  | Session
  | InvalidDataError
  | SessionAlreadyActiveError
  | AmbiguousPathTargetError
  | SegmentTargetForbiddenError
> => {
  const validationResult = await startSessionSchema(request);
  if (validationResult instanceof ValidationError) {
    return new InvalidDataError(validationResult.context.fields);
  }
  const validatedData = validationResult;

  const activeSession = await sessionRepository.findActiveByUserId(
    currentUser.id,
  );
  if (activeSession) {
    return new SessionAlreadyActiveError(activeSession.id);
  }

  const resolvedTarget = await resolveSegmentTarget(
    { learningPathMembershipPort, learningResourceOwnershipPort, currentUser },
    request.target,
  );
  if (
    resolvedTarget instanceof AmbiguousPathTargetError ||
    resolvedTarget instanceof SegmentTargetForbiddenError
  ) {
    return resolvedTarget;
  }

  const sessionId = await cryptoService.generateUUID();
  const now = new Date();

  const session: Session = {
    id: sessionId,
    userId: currentUser.id,
    startedAt: now,
    intent: validatedData.intent,
    plannedMin: validatedData.plannedMin,
  };
  await sessionRepository.save(session);

  const segmentId = await cryptoService.generateUUID();
  await sessionRepository.saveSegment({
    id: segmentId,
    sessionId,
    startSec: 0,
    ...resolvedTarget,
  });

  return session;
};
