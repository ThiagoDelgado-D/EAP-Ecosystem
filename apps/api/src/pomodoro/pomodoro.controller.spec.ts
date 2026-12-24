import {
  mockBreakRepository,
  mockCandidateNodesPort,
  mockLearningPathMembershipPort,
  mockLearningResourceOwnershipPort,
  mockNotificationPort,
  mockSessionRepository,
  mockSessionTargetSourcesPort,
  MIN_SESSION_DURATION_SEC,
  DEFAULT_BREAK_DURATION_SEC,
  PlannedTimeNotReachedError,
} from "@pomodoro/application";
import {
  CandidateNodeEnergyLevel,
  CandidateNodeMentalState,
  CandidateNodeProgress,
  SegmentTargetKind,
  DomainNotificationType,
} from "@pomodoro/domain";
import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import request from "supertest";
import {
  mockJwtService,
  UnauthorizedError,
  ValidationError,
  type MockedJwtService,
  type UUID,
} from "domain-lib";
import { CryptoServiceImpl } from "infrastructure-lib";
import { getRepositoryToken } from "@nestjs/typeorm";
import {
  BreakEntity,
  SegmentEntity,
  PomodoroSessionEntity,
} from "@pomodoro/infrastructure";
import {
  LearningPathEdgeEntity,
  LearningPathEntity,
  LearningPathNodeEntity,
  LearningResourceEntity,
} from "@learning-resource/infrastructure";
import { UserEntity } from "@user/infrastructure";
import { PomodoroModule } from "./pomodoro.module.js";
import { configureRequestHandling } from "../app-setup.js";

describe("PomodoroController (integration)", () => {
  let app: INestApplication;
  let sessionRepository: ReturnType<typeof mockSessionRepository>;
  let breakRepository: ReturnType<typeof mockBreakRepository>;
  let membershipPort: ReturnType<typeof mockLearningPathMembershipPort>;
  let resourceOwnershipPort: ReturnType<typeof mockLearningResourceOwnershipPort>;
  let notificationPort: ReturnType<typeof mockNotificationPort>;
  let candidateNodesPort: ReturnType<typeof mockCandidateNodesPort>;
  let sessionTargetSourcesPort: ReturnType<typeof mockSessionTargetSourcesPort>;
  let cryptoService: CryptoServiceImpl;
  let jwtService: MockedJwtService;

  let ownerId: UUID;
  let intruderId: UUID;
  let ownerToken: string;
  let intruderToken: string;

  beforeAll(async () => {
    cryptoService = new CryptoServiceImpl();
    ownerId = await cryptoService.generateUUID();
    intruderId = await cryptoService.generateUUID();

    sessionRepository = mockSessionRepository();
    breakRepository = mockBreakRepository();
    membershipPort = mockLearningPathMembershipPort();
    resourceOwnershipPort = mockLearningResourceOwnershipPort();
    notificationPort = mockNotificationPort();
    candidateNodesPort = mockCandidateNodesPort();
    sessionTargetSourcesPort = mockSessionTargetSourcesPort();
    jwtService = mockJwtService();

    const module = await Test.createTestingModule({
      imports: [PomodoroModule],
    })
      .overrideProvider(getRepositoryToken(PomodoroSessionEntity))
      .useValue({})
      .overrideProvider(getRepositoryToken(SegmentEntity))
      .useValue({})
      .overrideProvider(getRepositoryToken(BreakEntity))
      .useValue({})
      .overrideProvider(getRepositoryToken(LearningPathNodeEntity))
      .useValue({})
      .overrideProvider(getRepositoryToken(LearningPathEntity))
      .useValue({})
      .overrideProvider(getRepositoryToken(LearningPathEdgeEntity))
      .useValue({})
      .overrideProvider(getRepositoryToken(LearningResourceEntity))
      .useValue({})
      .overrideProvider(getRepositoryToken(UserEntity))
      .useValue({})
      .overrideProvider("IPomodoroSessionRepository")
      .useValue(sessionRepository)
      .overrideProvider("IPomodoroBreakRepository")
      .useValue(breakRepository)
      .overrideProvider("ILearningPathMembershipPort")
      .useValue(membershipPort)
      .overrideProvider("ILearningResourceOwnershipPort")
      .useValue(resourceOwnershipPort)
      .overrideProvider("INotificationPort")
      .useValue(notificationPort)
      .overrideProvider("ICandidateNodesPort")
      .useValue(candidateNodesPort)
      .overrideProvider("ISessionTargetSourcesPort")
      .useValue(sessionTargetSourcesPort)
      .overrideProvider("ICryptoService")
      .useValue(cryptoService)
      .overrideProvider("IJwtService")
      .useValue(jwtService)
      .compile();

    app = module.createNestApplication();
    configureRequestHandling(app);
    await app.init();

    ownerToken = await jwtService.sign({ sub: ownerId });
    intruderToken = await jwtService.sign({ sub: intruderId });
  });

  afterAll(async () => await app.close());

  afterEach(() => {
    sessionRepository.reset();
    breakRepository.reset();
    membershipPort.reset();
    resourceOwnershipPort.reset();
    notificationPort.reset();
    candidateNodesPort.reset();
    sessionTargetSourcesPort.reset();
  });

  const authHeader = (bearerToken: string = ownerToken) => ({
    Authorization: `Bearer ${bearerToken}`,
  });

  const backdateSession = (sessionId: UUID, secondsAgo: number) => {
    const stored = sessionRepository.sessions.find((s) => s.id === sessionId)!;
    stored.startedAt = new Date(Date.now() - secondsAgo * 1000);
  };

  describe("Unauthenticated access", () => {
    test("Should return 401 without a bearer token", async () => {
      const unauthenticatedResponse = await request(app.getHttpServer())
        .post("/api/v1/pomodoro/sessions")
        .send({ plannedMin: 25, target: { kind: "free" } })
        .expect(401);

      expect(unauthenticatedResponse.body).toEqual({ error: new UnauthorizedError().name });
    });
  });

  describe("Full session lifecycle", () => {
    test("starts a session, switches target, and ends it with a completion notification", async () => {
      const startResponse = await request(app.getHttpServer())
        .post("/api/v1/pomodoro/sessions")
        .set(authHeader())
        .send({
          plannedMin: 25,
          intent: "Deep work on the graph canvas",
          target: { kind: "free" },
        })
        .expect(201);

      const sessionId = startResponse.body.id;
      expect(startResponse.body.plannedMin).toBe(25);
      expect(startResponse.body.completedAt).toBeUndefined();

      backdateSession(sessionId, MIN_SESSION_DURATION_SEC + 60);

      const resourceId = await cryptoService.generateUUID();
      resourceOwnershipPort.grantResourceOwnership(resourceId, ownerId);
      const switchResponse = await request(app.getHttpServer())
        .patch(`/api/v1/pomodoro/sessions/${sessionId}/target`)
        .set(authHeader())
        .send({ target: { kind: "resource", resourceId } })
        .expect(200);

      expect(switchResponse.body.closedSegment.endSec).toBeDefined();
      expect(switchResponse.body.openedSegment).toMatchObject({
        targetKind: "resource",
        resourceId,
      });

      const endResponse = await request(app.getHttpServer())
        .post(`/api/v1/pomodoro/sessions/${sessionId}/end`)
        .set(authHeader())
        .expect(201);

      expect(endResponse.body.discarded).toBe(false);
      expect(endResponse.body.session.completedAt).toBeDefined();
      expect(endResponse.body.segments).toHaveLength(2);

      expect(notificationPort.notifications).toHaveLength(1);
      expect(notificationPort.notifications[0]!.type).toBe(
        DomainNotificationType.SESSION_COMPLETED,
      );
    });

    test("resolves a resource target to its owning node when exactly one path membership exists", async () => {
      const resourceId = await cryptoService.generateUUID();
      resourceOwnershipPort.grantResourceOwnership(resourceId, ownerId);
      const pathId = await cryptoService.generateUUID();
      const nodeId = await cryptoService.generateUUID();
      membershipPort.memberships[resourceId] = [
        { pathId, pathTitle: "Backend Fundamentals", nodeId },
      ];

      const startResponse = await request(app.getHttpServer())
        .post("/api/v1/pomodoro/sessions")
        .set(authHeader())
        .send({ plannedMin: 25, target: { kind: "resource", resourceId } })
        .expect(201);

      const resolvedSegment = sessionRepository.segments.find(
        (s) => s.sessionId === startResponse.body.id,
      );
      expect(resolvedSegment).toMatchObject({
        targetKind: SegmentTargetKind.NODE,
        learningPathId: pathId,
        learningPathNodeId: nodeId,
        resourceId,
      });
    });

    test("starts directly on a node target and ends with a single segment", async () => {
      const pathId = await cryptoService.generateUUID();
      const nodeId = await cryptoService.generateUUID();
      const resourceId = await cryptoService.generateUUID();
      resourceOwnershipPort.grantResourceOwnership(resourceId, ownerId);
      membershipPort.grantNodeOwnership(pathId, nodeId, ownerId);

      const startResponse = await request(app.getHttpServer())
        .post("/api/v1/pomodoro/sessions")
        .set(authHeader())
        .send({
          plannedMin: 45,
          target: {
            kind: "node",
            learningPathId: pathId,
            learningPathNodeId: nodeId,
            resourceId,
          },
        })
        .expect(201);
      const sessionId = startResponse.body.id;
      backdateSession(sessionId, MIN_SESSION_DURATION_SEC + 30);

      const endResponse = await request(app.getHttpServer())
        .post(`/api/v1/pomodoro/sessions/${sessionId}/end`)
        .set(authHeader())
        .expect(201);

      expect(endResponse.body.segments).toHaveLength(1);
      expect(endResponse.body.segments[0]).toMatchObject({
        targetKind: "node",
        learningPathId: pathId,
        learningPathNodeId: nodeId,
        startSec: 0,
      });
      expect(endResponse.body.segments[0].endSec).toBeDefined();
    });

    test("switches target on a stub node (no linked resource yet)", async () => {
      const pathId = await cryptoService.generateUUID();
      const stubNodeId = await cryptoService.generateUUID();
      membershipPort.grantNodeOwnership(pathId, stubNodeId, ownerId);

      const startResponse = await request(app.getHttpServer())
        .post("/api/v1/pomodoro/sessions")
        .set(authHeader())
        .send({ plannedMin: 25, target: { kind: "free" } })
        .expect(201);
      backdateSession(startResponse.body.id, 30);

      const switchResponse = await request(app.getHttpServer())
        .patch(`/api/v1/pomodoro/sessions/${startResponse.body.id}/target`)
        .set(authHeader())
        .send({
          target: {
            kind: "node",
            learningPathId: pathId,
            learningPathNodeId: stubNodeId,
          },
        })
        .expect(200);

      expect(switchResponse.body.openedSegment).toMatchObject({
        targetKind: "node",
        learningPathId: pathId,
        learningPathNodeId: stubNodeId,
      });
      expect(switchResponse.body.openedSegment.resourceId).toBeUndefined();
    });

    test("keeps a resource target as-is when it belongs to no path", async () => {
      const resourceId = await cryptoService.generateUUID();
      resourceOwnershipPort.grantResourceOwnership(resourceId, ownerId);

      const startResponse = await request(app.getHttpServer())
        .post("/api/v1/pomodoro/sessions")
        .set(authHeader())
        .send({ plannedMin: 25, target: { kind: "resource", resourceId } })
        .expect(201);

      const unresolvedSegment = sessionRepository.segments.find(
        (s) => s.sessionId === startResponse.body.id,
      );

      expect(unresolvedSegment).toMatchObject({
        targetKind: SegmentTargetKind.RESOURCE,
        resourceId,
      });
    });

    test("chains three targets in one session before ending it", async () => {
      const resourceId = await cryptoService.generateUUID();
      resourceOwnershipPort.grantResourceOwnership(resourceId, ownerId);
      const pathId = await cryptoService.generateUUID();
      const nodeId = await cryptoService.generateUUID();
      membershipPort.grantNodeOwnership(pathId, nodeId, ownerId);

      const startResponse = await request(app.getHttpServer())
        .post("/api/v1/pomodoro/sessions")
        .set(authHeader())
        .send({ plannedMin: 50, target: { kind: "free" } })
        .expect(201);
      const sessionId = startResponse.body.id;
      backdateSession(sessionId, MIN_SESSION_DURATION_SEC * 3);

      await request(app.getHttpServer())
        .patch(`/api/v1/pomodoro/sessions/${sessionId}/target`)
        .set(authHeader())
        .send({ target: { kind: "resource", resourceId } })
        .expect(200);

      await request(app.getHttpServer())
        .patch(`/api/v1/pomodoro/sessions/${sessionId}/target`)
        .set(authHeader())
        .send({
          target: {
            kind: "node",
            learningPathId: pathId,
            learningPathNodeId: nodeId,
          },
        })
        .expect(200);

      const endResponse = await request(app.getHttpServer())
        .post(`/api/v1/pomodoro/sessions/${sessionId}/end`)
        .set(authHeader())
        .expect(201);

      expect(endResponse.body.segments).toHaveLength(3);

      const [freeSegment, resourceSegment, nodeSegment] =
        endResponse.body.segments;

      expect(freeSegment).toMatchObject({ targetKind: "free", startSec: 0 });
      expect(resourceSegment).toMatchObject({
        targetKind: "resource",
        resourceId,
      });

      expect(nodeSegment).toMatchObject({
        targetKind: "node",
        learningPathId: pathId,
        learningPathNodeId: nodeId,
      });

      expect(resourceSegment.startSec).toBe(freeSegment.endSec);
      expect(nodeSegment.startSec).toBe(resourceSegment.endSec);
      expect(nodeSegment.endSec).toBeDefined();
    });

    test("allows starting a new session right after the previous one ends", async () => {
      const firstStart = await request(app.getHttpServer())
        .post("/api/v1/pomodoro/sessions")
        .set(authHeader())
        .send({ plannedMin: 25, target: { kind: "free" } })
        .expect(201);
      backdateSession(firstStart.body.id, MIN_SESSION_DURATION_SEC + 5);

      await request(app.getHttpServer())
        .post(`/api/v1/pomodoro/sessions/${firstStart.body.id}/end`)
        .set(authHeader())
        .expect(201);

      const secondStart = await request(app.getHttpServer())
        .post("/api/v1/pomodoro/sessions")
        .set(authHeader())
        .send({ plannedMin: 15, target: { kind: "free" } })
        .expect(201);

      expect(secondStart.body.id).not.toBe(firstStart.body.id);
      expect(sessionRepository.sessions).toHaveLength(2);
    });
  });

  describe("Attach", () => {
    test("retargets the open segment in place without opening a new one", async () => {
      const startResponse = await request(app.getHttpServer())
        .post("/api/v1/pomodoro/sessions")
        .set(authHeader())
        .send({ plannedMin: 25, target: { kind: "free" } })
        .expect(201);
      const sessionId = startResponse.body.id;
      backdateSession(sessionId, MIN_SESSION_DURATION_SEC + 30);

      const pathId = await cryptoService.generateUUID();
      const nodeId = await cryptoService.generateUUID();
      membershipPort.grantNodeOwnership(pathId, nodeId, ownerId);
      const attachResponse = await request(app.getHttpServer())
        .patch(`/api/v1/pomodoro/sessions/${sessionId}/attach`)
        .set(authHeader())
        .send({
          target: {
            kind: "node",
            learningPathId: pathId,
            learningPathNodeId: nodeId,
          },
        })
        .expect(200);

      expect(attachResponse.body.segment).toMatchObject({
        targetKind: "node",
        learningPathId: pathId,
        learningPathNodeId: nodeId,
        startSec: 0,
      });
      expect(attachResponse.body.segment.endSec).toBeUndefined();

      const segments = sessionRepository.segments.filter(
        (s) => s.sessionId === sessionId,
      );
      expect(segments).toHaveLength(1);
    });

    test("Should return 403 when a different user tries to attach", async () => {
      const startResponse = await request(app.getHttpServer())
        .post("/api/v1/pomodoro/sessions")
        .set(authHeader())
        .send({ plannedMin: 25, target: { kind: "free" } })
        .expect(201);

      const forbiddenAttachResponse = await request(app.getHttpServer())
        .patch(`/api/v1/pomodoro/sessions/${startResponse.body.id}/attach`)
        .set(authHeader(intruderToken))
        .send({ target: { kind: "free" } })
        .expect(403);

      expect(forbiddenAttachResponse.body).toEqual({ error: "SESSION_FORBIDDEN_ERROR" });
    });
  });

  describe("Active session", () => {
    test("returns null when the user has no active session", async () => {
      const response = await request(app.getHttpServer())
        .get("/api/v1/pomodoro/sessions/active")
        .set(authHeader())
        .expect(200);

      expect(response.body).toEqual({});
    });

    test("returns the active session with its segments", async () => {
      const startResponse = await request(app.getHttpServer())
        .post("/api/v1/pomodoro/sessions")
        .set(authHeader())
        .send({
          plannedMin: 25,
          intent: "Rehydrate me",
          target: { kind: "free" },
        })
        .expect(201);

      const response = await request(app.getHttpServer())
        .get("/api/v1/pomodoro/sessions/active")
        .set(authHeader())
        .expect(200);

      expect(response.body.session.id).toBe(startResponse.body.id);
      expect(response.body.session.intent).toBe("Rehydrate me");
      expect(response.body.segments).toHaveLength(1);
      expect(response.body.segments[0]).toMatchObject({
        targetKind: "free",
        startSec: 0,
      });
    });

    test("does not return another user's active session", async () => {
      await request(app.getHttpServer())
        .post("/api/v1/pomodoro/sessions")
        .set(authHeader())
        .send({ plannedMin: 25, target: { kind: "free" } })
        .expect(201);

      const response = await request(app.getHttpServer())
        .get("/api/v1/pomodoro/sessions/active")
        .set(authHeader(intruderToken))
        .expect(200);

      expect(response.body).toEqual({});
    });

    test("auto-closes a session left open past plannedMin and notifies", async () => {
      const startResponse = await request(app.getHttpServer())
        .post("/api/v1/pomodoro/sessions")
        .set(authHeader())
        .send({ plannedMin: 25, target: { kind: "free" } })
        .expect(201);
      const sessionId = startResponse.body.id;
      backdateSession(sessionId, 25 * 60 + 60);

      const response = await request(app.getHttpServer())
        .get("/api/v1/pomodoro/sessions/active")
        .set(authHeader())
        .expect(200);

      expect(response.body.autoClosed).toBe(true);
      expect(response.body.session).toMatchObject({
        id: sessionId,
        autoCompleted: true,
      });
      expect(response.body.segments[0]).toMatchObject({ endSec: 25 * 60 });
      expect(notificationPort.notifications).toHaveLength(1);
      expect(notificationPort.notifications[0]!.type).toBe(
        DomainNotificationType.SESSION_COMPLETED,
      );
    });
  });

  describe("Continue session", () => {
    test("closes the session at its boundary and starts a new one against the same target", async () => {
      const startResponse = await request(app.getHttpServer())
        .post("/api/v1/pomodoro/sessions")
        .set(authHeader())
        .send({ plannedMin: 25, target: { kind: "free" } })
        .expect(201);
      const sessionId = startResponse.body.id;
      backdateSession(sessionId, 25 * 60 + 60);

      const continueResponse = await request(app.getHttpServer())
        .post(`/api/v1/pomodoro/sessions/${sessionId}/continue`)
        .set(authHeader())
        .expect(201);

      expect(continueResponse.body.closedSession).toMatchObject({
        id: sessionId,
        autoCompleted: false,
      });
      expect(continueResponse.body.session.id).not.toBe(sessionId);
      expect(continueResponse.body.segments).toHaveLength(1);
      expect(continueResponse.body.segments[0]).toMatchObject({
        targetKind: "free",
        startSec: 0,
      });
    });

    test("Should return 409 when the session hasn't reached its planned time yet", async () => {
      const startResponse = await request(app.getHttpServer())
        .post("/api/v1/pomodoro/sessions")
        .set(authHeader())
        .send({ plannedMin: 25, target: { kind: "free" } })
        .expect(201);
      const sessionId = startResponse.body.id;

      const earlyContinueResponse = await request(app.getHttpServer())
        .post(`/api/v1/pomodoro/sessions/${sessionId}/continue`)
        .set(authHeader())
        .expect(409);

      expect(earlyContinueResponse.body).toEqual({
        error: new PlannedTimeNotReachedError(sessionId).name,
        sessionId,
      });
    });

    test("Should return 403 when a different user tries to continue", async () => {
      const startResponse = await request(app.getHttpServer())
        .post("/api/v1/pomodoro/sessions")
        .set(authHeader())
        .send({ plannedMin: 25, target: { kind: "free" } })
        .expect(201);

      const forbiddenContinueResponse = await request(app.getHttpServer())
        .post(`/api/v1/pomodoro/sessions/${startResponse.body.id}/continue`)
        .set(authHeader(intruderToken))
        .expect(403);

      expect(forbiddenContinueResponse.body).toEqual({ error: "SESSION_FORBIDDEN_ERROR" });
    });
  });

  describe("Extend session", () => {
    test("extends the running session's plannedMin in place", async () => {
      const startResponse = await request(app.getHttpServer())
        .post("/api/v1/pomodoro/sessions")
        .set(authHeader())
        .send({ plannedMin: 25, target: { kind: "free" } })
        .expect(201);
      const sessionId = startResponse.body.id;

      const extendResponse = await request(app.getHttpServer())
        .patch(`/api/v1/pomodoro/sessions/${sessionId}/extend`)
        .set(authHeader())
        .send({ minutes: 5 })
        .expect(200);

      expect(extendResponse.body.id).toBe(sessionId);
      expect(extendResponse.body.plannedMin).toBe(30);
    });

    test("Should return 403 when a different user tries to extend", async () => {
      const startResponse = await request(app.getHttpServer())
        .post("/api/v1/pomodoro/sessions")
        .set(authHeader())
        .send({ plannedMin: 25, target: { kind: "free" } })
        .expect(201);

      const forbiddenExtendResponse = await request(app.getHttpServer())
        .patch(`/api/v1/pomodoro/sessions/${startResponse.body.id}/extend`)
        .set(authHeader(intruderToken))
        .send({ minutes: 5 })
        .expect(403);

      expect(forbiddenExtendResponse.body).toEqual({ error: "SESSION_FORBIDDEN_ERROR" });
    });
  });

  describe("Breaks", () => {
    test("persists a break, fires a break-started notification and returns it", async () => {
      const response = await request(app.getHttpServer())
        .post("/api/v1/pomodoro/breaks")
        .set(authHeader())
        .expect(201);

      expect(notificationPort.notifications).toHaveLength(1);
      expect(notificationPort.notifications[0]!.type).toBe(
        DomainNotificationType.BREAK_STARTED,
      );
      expect(response.body.durationSec).toBe(DEFAULT_BREAK_DURATION_SEC);
      expect(response.body.id).toBeDefined();
      expect(response.body.endedAt).toBeUndefined();
    });

    test("rejects starting a break when the user already has one active", async () => {
      await request(app.getHttpServer())
        .post("/api/v1/pomodoro/breaks")
        .set(authHeader())
        .expect(201);

      await request(app.getHttpServer())
        .post("/api/v1/pomodoro/breaks")
        .set(authHeader())
        .expect(409);
    });

    test("rehydrates the user's active break", async () => {
      const startResponse = await request(app.getHttpServer())
        .post("/api/v1/pomodoro/breaks")
        .set(authHeader())
        .expect(201);

      const response = await request(app.getHttpServer())
        .get("/api/v1/pomodoro/breaks/active")
        .set(authHeader())
        .expect(200);

      expect(response.body.id).toBe(startResponse.body.id);
    });

    test("does not return another user's active break", async () => {
      await request(app.getHttpServer())
        .post("/api/v1/pomodoro/breaks")
        .set(authHeader())
        .expect(201);

      const response = await request(app.getHttpServer())
        .get("/api/v1/pomodoro/breaks/active")
        .set(authHeader(intruderToken))
        .expect(200);

      expect(response.body).toEqual({});
    });

    test("extends the break's duration", async () => {
      const startResponse = await request(app.getHttpServer())
        .post("/api/v1/pomodoro/breaks")
        .set(authHeader())
        .expect(201);

      const response = await request(app.getHttpServer())
        .patch(`/api/v1/pomodoro/breaks/${startResponse.body.id}/extend`)
        .set(authHeader())
        .send({ seconds: 60 })
        .expect(200);

      expect(response.body.durationSec).toBe(DEFAULT_BREAK_DURATION_SEC + 60);
    });

    test("rejects extending another user's break", async () => {
      const startResponse = await request(app.getHttpServer())
        .post("/api/v1/pomodoro/breaks")
        .set(authHeader())
        .expect(201);

      const response = await request(app.getHttpServer())
        .patch(`/api/v1/pomodoro/breaks/${startResponse.body.id}/extend`)
        .set(authHeader(intruderToken))
        .send({ seconds: 60 })
        .expect(403);

      expect(response.body).toEqual({ error: "BREAK_FORBIDDEN_ERROR" });
    });

    test("rejects extending a break that does not exist", async () => {
      const nonExistentBreakId = await cryptoService.generateUUID();

      const response = await request(app.getHttpServer())
        .patch(`/api/v1/pomodoro/breaks/${nonExistentBreakId}/extend`)
        .set(authHeader())
        .send({ seconds: 60 })
        .expect(404);

      expect(response.body).toEqual({ error: "BREAK_NOT_FOUND_ERROR" });
    });

    test("ends the break", async () => {
      const startResponse = await request(app.getHttpServer())
        .post("/api/v1/pomodoro/breaks")
        .set(authHeader())
        .expect(201);

      const response = await request(app.getHttpServer())
        .post(`/api/v1/pomodoro/breaks/${startResponse.body.id}/end`)
        .set(authHeader())
        .expect(201);

      expect(response.body.endedAt).toBeDefined();

      const activeAfterEnd = await request(app.getHttpServer())
        .get("/api/v1/pomodoro/breaks/active")
        .set(authHeader())
        .expect(200);
      expect(activeAfterEnd.body).toEqual({});
    });

    test("rejects ending an already-ended break", async () => {
      const startResponse = await request(app.getHttpServer())
        .post("/api/v1/pomodoro/breaks")
        .set(authHeader())
        .expect(201);
      await request(app.getHttpServer())
        .post(`/api/v1/pomodoro/breaks/${startResponse.body.id}/end`)
        .set(authHeader())
        .expect(201);

      const response = await request(app.getHttpServer())
        .post(`/api/v1/pomodoro/breaks/${startResponse.body.id}/end`)
        .set(authHeader())
        .expect(409);

      expect(response.body).toEqual({
        error: "BREAK_NOT_ACTIVE_ERROR",
        breakId: startResponse.body.id,
      });
    });

    test("rejects ending another user's break", async () => {
      const startResponse = await request(app.getHttpServer())
        .post("/api/v1/pomodoro/breaks")
        .set(authHeader())
        .expect(201);

      const response = await request(app.getHttpServer())
        .post(`/api/v1/pomodoro/breaks/${startResponse.body.id}/end`)
        .set(authHeader(intruderToken))
        .expect(403);

      expect(response.body).toEqual({ error: "BREAK_FORBIDDEN_ERROR" });
    });
  });

  describe("Suggestion", () => {
    test("ranks an in-progress node above a pending one", async () => {
      const pathId = await cryptoService.generateUUID();
      const inProgressNodeId = await cryptoService.generateUUID();
      const pendingNodeId = await cryptoService.generateUUID();
      candidateNodesPort.nodesByUser[ownerId] = [
        {
          pathId,
          pathTitle: "Frontend Architecture Mastery",
          nodeId: pendingNodeId,
          nodeTitle: "Signals Deep Dive",
          progress: CandidateNodeProgress.PENDING,
          prerequisitesDone: true,
        },
        {
          pathId,
          pathTitle: "Frontend Architecture Mastery",
          nodeId: inProgressNodeId,
          nodeTitle: "Angular Official Docs",
          progress: CandidateNodeProgress.IN_PROGRESS,
          prerequisitesDone: true,
        },
      ];

      const response = await request(app.getHttpServer())
        .get("/api/v1/pomodoro/suggestion")
        .set(authHeader())
        .expect(200);

      expect(response.body[0].nodeId).toBe(inProgressNodeId);
      expect(response.body[0].why).toContain("already open");
    });

    test("suggests nothing when the learner can't use path steps", async () => {
      candidateNodesPort.nodesByUser[ownerId] = [
        {
          pathId: await cryptoService.generateUUID(),
          pathTitle: "TypeScript, Step by Step",
          nodeId: await cryptoService.generateUUID(),
          nodeTitle: "TypeScript Handbook",
          progress: CandidateNodeProgress.PENDING,
          prerequisitesDone: true,
        },
      ];
      sessionTargetSourcesPort.usersWithoutPathSteps.add(ownerId);

      const response = await request(app.getHttpServer())
        .get("/api/v1/pomodoro/suggestion")
        .set(authHeader())
        .expect(200);

      expect(response.body).toEqual([]);
    });

    test("excludes a node that is already done", async () => {
      candidateNodesPort.nodesByUser[ownerId] = [
        {
          pathId: await cryptoService.generateUUID(),
          pathTitle: "TypeScript, Step by Step",
          nodeId: await cryptoService.generateUUID(),
          nodeTitle: "TypeScript Handbook",
          progress: CandidateNodeProgress.DONE,
          prerequisitesDone: true,
        },
      ];

      const response = await request(app.getHttpServer())
        .get("/api/v1/pomodoro/suggestion")
        .set(authHeader())
        .expect(200);

      expect(response.body).toEqual([]);
    });

    test("forwards the energy query through to the response", async () => {
      const matchingNodeId = await cryptoService.generateUUID();
      candidateNodesPort.nodesByUser[ownerId] = [
        {
          pathId: await cryptoService.generateUUID(),
          pathTitle: "System Design Prep",
          nodeId: matchingNodeId,
          nodeTitle: "CAP Theorem",
          progress: CandidateNodeProgress.PENDING,
          prerequisitesDone: true,
          resourceId: await cryptoService.generateUUID(),
          resourceEnergyLevel: CandidateNodeEnergyLevel.HIGH,
        },
      ];

      const response = await request(app.getHttpServer())
        .get("/api/v1/pomodoro/suggestion")
        .query({ energy: CandidateNodeEnergyLevel.HIGH })
        .set(authHeader())
        .expect(200);

      expect(response.body[0].nodeId).toBe(matchingNodeId);
      expect(response.body[0].why).toContain("fits high energy");
    });

    test("forwards the mental state query through to the response", async () => {
      const reviewNodeId = await cryptoService.generateUUID();
      candidateNodesPort.nodesByUser[ownerId] = [
        {
          pathId: await cryptoService.generateUUID(),
          pathTitle: "System Design Prep",
          nodeId: reviewNodeId,
          nodeTitle: "CAP Theorem",
          progress: CandidateNodeProgress.PENDING,
          prerequisitesDone: true,
          resourceId: await cryptoService.generateUUID(),
          resourceMentalState: CandidateNodeMentalState.REVIEW,
        },
      ];

      const response = await request(app.getHttpServer())
        .get("/api/v1/pomodoro/suggestion")
        .query({ mentalState: CandidateNodeMentalState.REVIEW })
        .set(authHeader())
        .expect(200);

      expect(response.body[0].nodeId).toBe(reviewNodeId);
      expect(response.body[0].why).toContain("fits your review mindset");
    });

    test("Should return 400 when mental state is not a known state", async () => {
      const invalidMentalStateResponse = await request(app.getHttpServer())
        .get("/api/v1/pomodoro/suggestion")
        .query({ mentalState: "daydreaming" })
        .set(authHeader())
        .expect(400);

      expect(invalidMentalStateResponse.body.fields.mentalState).toContain("Mental state");
    });

    test("Should return 400 when energy is not a known level", async () => {
      const invalidEnergyResponse = await request(app.getHttpServer())
        .get("/api/v1/pomodoro/suggestion")
        .query({ energy: "extreme" })
        .set(authHeader())
        .expect(400);

      expect(invalidEnergyResponse.body.fields.energy).toContain("Energy");
    });
  });

  describe("Error cases", () => {
    test("Should return 400 when plannedMin is missing on start", async () => {
      const missingPlannedMinResponse = await request(app.getHttpServer())
        .post("/api/v1/pomodoro/sessions")
        .set(authHeader())
        .send({ target: { kind: "free" } })
        .expect(400);

      expect(missingPlannedMinResponse.body.error).toBe(new ValidationError({}).name);
      expect(missingPlannedMinResponse.body.fields).toHaveProperty("plannedMin");
    });

    test("Should return 409 when starting a session while one is already active", async () => {
      await request(app.getHttpServer())
        .post("/api/v1/pomodoro/sessions")
        .set(authHeader())
        .send({ plannedMin: 25, target: { kind: "free" } })
        .expect(201);

      const duplicateStartResponse = await request(app.getHttpServer())
        .post("/api/v1/pomodoro/sessions")
        .set(authHeader())
        .send({ plannedMin: 25, target: { kind: "free" } })
        .expect(409);

      expect(duplicateStartResponse.body.activeSessionId).toBeDefined();
    });

    test("Should return 409 when a resource target has more than one path membership", async () => {
      const resourceId = await cryptoService.generateUUID();
      resourceOwnershipPort.grantResourceOwnership(resourceId, ownerId);
      membershipPort.memberships[resourceId] = [
        {
          pathId: await cryptoService.generateUUID(),
          pathTitle: "Kubernetes Internals",
          nodeId: await cryptoService.generateUUID(),
        },
        {
          pathId: await cryptoService.generateUUID(),
          pathTitle: "Distributed Tracing Guide",
          nodeId: await cryptoService.generateUUID(),
        },
      ];

      const ambiguousTargetResponse = await request(app.getHttpServer())
        .post("/api/v1/pomodoro/sessions")
        .set(authHeader())
        .send({ plannedMin: 25, target: { kind: "resource", resourceId } })
        .expect(409);

      expect(ambiguousTargetResponse.body.candidates).toHaveLength(2);
    });

    test("Should return 403 when starting a session on a node from another user's learning path", async () => {
      const strangersPathId = await cryptoService.generateUUID();
      const strangersNodeId = await cryptoService.generateUUID();
      membershipPort.grantNodeOwnership(strangersPathId, strangersNodeId, intruderId);

      const forbiddenStartResponse = await request(app.getHttpServer())
        .post("/api/v1/pomodoro/sessions")
        .set(authHeader())
        .send({
          plannedMin: 25,
          target: {
            kind: "node",
            learningPathId: strangersPathId,
            learningPathNodeId: strangersNodeId,
          },
        })
        .expect(403);

      expect(forbiddenStartResponse.body).toEqual({ error: "SEGMENT_TARGET_FORBIDDEN_ERROR" });
      expect(sessionRepository.sessions).toHaveLength(0);
    });

    test("Should return 403 when a different user tries to switch target", async () => {
      const startResponse = await request(app.getHttpServer())
        .post("/api/v1/pomodoro/sessions")
        .set(authHeader())
        .send({ plannedMin: 25, target: { kind: "free" } })
        .expect(201);

      const forbiddenSwitchResponse = await request(app.getHttpServer())
        .patch(`/api/v1/pomodoro/sessions/${startResponse.body.id}/target`)
        .set(authHeader(intruderToken))
        .send({ target: { kind: "free" } })
        .expect(403);

      expect(forbiddenSwitchResponse.body).toEqual({ error: "SESSION_FORBIDDEN_ERROR" });
    });

    test("Should return 404 when ending a session that does not exist", async () => {
      const nonExistentSessionId = await cryptoService.generateUUID();

      const sessionNotFoundResponse = await request(app.getHttpServer())
        .post(`/api/v1/pomodoro/sessions/${nonExistentSessionId}/end`)
        .set(authHeader())
        .expect(404);

      expect(sessionNotFoundResponse.body).toEqual({ error: "SESSION_NOT_FOUND_ERROR" });
    });

    test("Should return 409 when ending a session that already ended", async () => {
      const startResponse = await request(app.getHttpServer())
        .post("/api/v1/pomodoro/sessions")
        .set(authHeader())
        .send({ plannedMin: 25, target: { kind: "free" } })
        .expect(201);
      const sessionId = startResponse.body.id;
      backdateSession(sessionId, MIN_SESSION_DURATION_SEC + 60);

      await request(app.getHttpServer())
        .post(`/api/v1/pomodoro/sessions/${sessionId}/end`)
        .set(authHeader())
        .expect(201);

      const alreadyEndedResponse = await request(app.getHttpServer())
        .post(`/api/v1/pomodoro/sessions/${sessionId}/end`)
        .set(authHeader())
        .expect(409);

      expect(alreadyEndedResponse.body.sessionId).toBe(sessionId);
    });

    test("Should return 409 when the session has no open segment", async () => {
      const startResponse = await request(app.getHttpServer())
        .post("/api/v1/pomodoro/sessions")
        .set(authHeader())
        .send({ plannedMin: 25, target: { kind: "free" } })
        .expect(201);
      const sessionId = startResponse.body.id;
      backdateSession(sessionId, MIN_SESSION_DURATION_SEC + 60);

      const openSegment =
        await sessionRepository.findOpenSegmentBySessionId(sessionId);
      await sessionRepository.updateSegment({ ...openSegment!, endSec: 120 });

      const noOpenSegmentResponse = await request(app.getHttpServer())
        .post(`/api/v1/pomodoro/sessions/${sessionId}/end`)
        .set(authHeader())
        .expect(409);

      expect(noOpenSegmentResponse.body.sessionId).toBe(sessionId);
    });

    test("Should discard a session shorter than the minimum duration, without notifying", async () => {
      const startResponse = await request(app.getHttpServer())
        .post("/api/v1/pomodoro/sessions")
        .set(authHeader())
        .send({ plannedMin: 25, target: { kind: "free" } })
        .expect(201);

      const discardedEndResponse = await request(app.getHttpServer())
        .post(`/api/v1/pomodoro/sessions/${startResponse.body.id}/end`)
        .set(authHeader())
        .expect(201);

      expect(discardedEndResponse.body).toEqual({ discarded: true });
      expect(notificationPort.notifications).toHaveLength(0);
    });
  });

  describe("History", () => {
    test("returns sessions, segments, and breaks within the given range", async () => {
      sessionRepository.sessions.push({
        id: await cryptoService.generateUUID(),
        userId: ownerId,
        startedAt: new Date("2026-09-10T10:00:00Z"),
        plannedMin: 25,
      });
      breakRepository.breaks.push({
        id: await cryptoService.generateUUID(),
        userId: ownerId,
        startedAt: new Date("2026-09-10T11:00:00Z"),
        durationSec: 300,
      });

      const response = await request(app.getHttpServer())
        .get("/api/v1/pomodoro/history")
        .query({ since: "2026-09-08T00:00:00Z" })
        .set(authHeader())
        .expect(200);

      expect(response.body.sessions).toHaveLength(1);
      expect(response.body.breaks).toHaveLength(1);
    });

    test("excludes rows outside the given range", async () => {
      sessionRepository.sessions.push({
        id: await cryptoService.generateUUID(),
        userId: ownerId,
        startedAt: new Date("2026-09-01T10:00:00Z"),
        plannedMin: 25,
      });

      const response = await request(app.getHttpServer())
        .get("/api/v1/pomodoro/history")
        .query({ since: "2026-09-08T00:00:00Z" })
        .set(authHeader())
        .expect(200);

      expect(response.body.sessions).toHaveLength(0);
    });

    test("does not return another user's sessions or breaks", async () => {
      sessionRepository.sessions.push({
        id: await cryptoService.generateUUID(),
        userId: ownerId,
        startedAt: new Date("2026-09-10T10:00:00Z"),
        plannedMin: 25,
      });

      const response = await request(app.getHttpServer())
        .get("/api/v1/pomodoro/history")
        .query({ since: "2026-09-08T00:00:00Z" })
        .set(authHeader(intruderToken))
        .expect(200);

      expect(response.body.sessions).toHaveLength(0);
      expect(response.body.breaks).toHaveLength(0);
    });

    test("rejects a request missing since", async () => {
      await request(app.getHttpServer())
        .get("/api/v1/pomodoro/history")
        .set(authHeader())
        .expect(400);
    });
  });
});
