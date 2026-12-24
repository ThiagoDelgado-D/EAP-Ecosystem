import {
  createValidationSchema,
  type CurrentUser,
  InvalidDataError,
  isErrorResult,
  optionalEnum,
  optionalString,
  optionalNumber,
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
  type LearningPathNodePatch,
} from "@learning-resource/domain";
import {
  LearningPathForbiddenError,
  LearningPathNodeNotFoundError,
  LearningPathNotFoundError,
} from "../../errors/learning-path-errors.js";
import type { LearningResourceNotFoundError } from "../../errors/learning-resource-not-found.js";
import { findUnavailableLearningResource } from "../learning-resource/find-unavailable-learning-resource.js";
import { verifyLearningPathOwnership } from "./verify-learning-path-ownership.js";

export interface UpdateLearningPathNodeDependencies {
  learningPathRepository: ILearningPathRepository;
  learningResourceRepository: ILearningResourceRepository;
  currentUser: CurrentUser;
}

export interface UpdateLearningPathNodeRequest {
  pathId: UUID;
  nodeId: UUID;
  title?: string;
  description?: string;
  externalUrl?: string;
  learningResourceId?: UUID | null;
  order?: number;
  progress?: NodeProgress;
}

const updateLearningPathNodeSchema = createValidationSchema<
  Omit<UpdateLearningPathNodeRequest, "learningResourceId">
>({
  pathId: uuidField("PathId", { required: true }),
  nodeId: uuidField("NodeId", { required: true }),
  title: optionalString("Title", { maxLength: 200 }),
  description: optionalString("Description", { maxLength: 1000 }),
  externalUrl: urlField("ExternalUrl", { required: false, allowEmpty: true }),
  order: optionalNumber("Order", { integer: true }),
  progress: optionalEnum(Object.values(NodeProgress) as NodeProgress[], "Progress"),
});

export const updateLearningPathNode = async (
  {
    learningPathRepository,
    learningResourceRepository,
    currentUser,
  }: UpdateLearningPathNodeDependencies,
  request: UpdateLearningPathNodeRequest,
): Promise<
  | LearningPathNode
  | LearningPathNotFoundError
  | LearningPathForbiddenError
  | LearningPathNodeNotFoundError
  | LearningResourceNotFoundError
  | InvalidDataError
> => {
  const validationResult = await updateLearningPathNodeSchema(request);
  if (validationResult instanceof ValidationError) {
    return new InvalidDataError(validationResult.context.fields);
  }

  let learningResourceIdPatch: Pick<LearningPathNodePatch, "learningResourceId" | "stubScope"> | undefined;

  if (typeof request.learningResourceId === "string") {
    const result = uuidField("LearningResourceId", { required: true })(request.learningResourceId);
    if (!result.isValid) {
      return new InvalidDataError({ learningResourceId: result.error });
    }
    learningResourceIdPatch = { learningResourceId: result.value, stubScope: null };
  } else if (request.learningResourceId === null) {
    learningResourceIdPatch = { learningResourceId: null, stubScope: StubScope.PATH_LOCAL };
  } else if (request.learningResourceId !== undefined) {
    return new InvalidDataError({ learningResourceId: "Must be a valid UUID or null" });
  }

  const { pathId, nodeId, title, description, externalUrl, order, progress } = validationResult;

  const path = await verifyLearningPathOwnership(learningPathRepository, pathId, currentUser);
  if (isErrorResult(path)) return path;

  const node = await learningPathRepository.findNodeById(nodeId);
  if (!node || node.pathId !== pathId) return new LearningPathNodeNotFoundError();

  if (learningResourceIdPatch?.learningResourceId) {
    const unavailableResource = await findUnavailableLearningResource(
      learningResourceRepository,
      learningResourceIdPatch.learningResourceId,
      currentUser,
    );
    if (unavailableResource) return unavailableResource;
  }

  const patch: LearningPathNodePatch = {
    ...(title !== undefined && { title }),
    ...(description !== undefined && { description }),
    ...(externalUrl !== undefined && { externalUrl }),
    ...(order !== undefined && { order }),
    ...(progress !== undefined && { progress }),
    ...(learningResourceIdPatch ?? {}),
  };

  return learningPathRepository.updateNode(nodeId, patch);
};
