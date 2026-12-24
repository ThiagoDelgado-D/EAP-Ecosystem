import {
  createValidationSchema,
  type CryptoService,
  type CurrentUser,
  InvalidDataError,
  isErrorResult,
  optionalEnum,
  optionalString,
  optionalNumber,
  stringField,
  urlField,
  uuidField,
  ValidationError,
  type UUID,
} from "domain-lib";
import {
  NodeProgress,
  StubScope,
  type ILearningPathRepository,
  type ILearningResourceRepository,
  type LearningPathNode,
} from "@learning-resource/domain";
import {
  LearningPathForbiddenError,
  LearningPathNotFoundError,
} from "../../errors/learning-path-errors.js";
import type { LearningResourceNotFoundError } from "../../errors/learning-resource-not-found.js";
import { findUnavailableLearningResource } from "../learning-resource/find-unavailable-learning-resource.js";
import { verifyLearningPathOwnership } from "./verify-learning-path-ownership.js";

export interface AddLearningPathNodeDependencies {
  learningPathRepository: ILearningPathRepository;
  learningResourceRepository: ILearningResourceRepository;
  cryptoService: CryptoService;
  currentUser: CurrentUser;
}

export interface AddLearningPathNodeRequest {
  pathId: UUID;
  title: string;
  description?: string;
  externalUrl?: string;
  learningResourceId?: UUID;
  stubScope?: StubScope;
  order?: number;
  progress?: NodeProgress;
}

const addLearningPathNodeSchema = createValidationSchema<AddLearningPathNodeRequest>({
  pathId: uuidField("PathId", { required: true }),
  title: stringField("Title", { required: true, maxLength: 200 }),
  description: optionalString("Description", { maxLength: 1000 }),
  externalUrl: urlField("ExternalUrl", { required: false, allowEmpty: true }),
  learningResourceId: uuidField("LearningResourceId", { required: false }),
  stubScope: optionalEnum(Object.values(StubScope) as StubScope[], "StubScope"),
  order: optionalNumber("Order", { integer: true }),
  progress: optionalEnum(Object.values(NodeProgress) as NodeProgress[], "Progress"),
});

export const addLearningPathNode = async (
  {
    learningPathRepository,
    learningResourceRepository,
    cryptoService,
    currentUser,
  }: AddLearningPathNodeDependencies,
  request: AddLearningPathNodeRequest,
): Promise<
  | LearningPathNode
  | LearningPathNotFoundError
  | LearningPathForbiddenError
  | LearningResourceNotFoundError
  | InvalidDataError
> => {
  const validationResult = await addLearningPathNodeSchema(request);
  if (validationResult instanceof ValidationError) {
    return new InvalidDataError(validationResult.context.fields);
  }

  const { pathId, title, description, externalUrl, learningResourceId, stubScope, order, progress } = validationResult;

  const path = await verifyLearningPathOwnership(learningPathRepository, pathId, currentUser);
  if (isErrorResult(path)) return path;

  if (learningResourceId) {
    const unavailableResource = await findUnavailableLearningResource(
      learningResourceRepository,
      learningResourceId,
      currentUser,
    );
    if (unavailableResource) return unavailableResource;
  }

  const id = await cryptoService.generateUUID();
  const now = new Date();

  const node: LearningPathNode = learningResourceId
    ? {
        id,
        pathId,
        title,
        description,
        externalUrl,
        learningResourceId,
        order,
        progress: progress ?? NodeProgress.PENDING,
        createdAt: now,
        updatedAt: now,
      }
    : {
        id,
        pathId,
        title,
        description,
        externalUrl,
        stubScope: stubScope ?? StubScope.PATH_LOCAL,
        order,
        progress: progress ?? NodeProgress.PENDING,
        createdAt: now,
        updatedAt: now,
      };

  return learningPathRepository.saveNode(node);
};
