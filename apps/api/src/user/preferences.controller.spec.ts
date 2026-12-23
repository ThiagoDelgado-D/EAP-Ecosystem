import { faker } from "@faker-js/faker";
import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import {
  CAPABILITY_CATALOG,
  CapabilityKey,
  CapabilityState,
  DEFAULT_ENABLED_MODULES,
  ModuleKey,
  WEEKLY_GOAL_MINUTES_RANGE,
  composeSetup,
  type User,
} from "@user/domain";
import {
  generateIntakeAnswers,
  generateUser,
  generateWeeklyGoalMinutes,
} from "@user/application";
import { createUserTestApp, type UserTestApp } from "./user-module.fixture.js";

describe("PreferencesController (integration)", () => {
  let app: INestApplication;
  let userRepo: UserTestApp["userRepo"];
  let learner: User;
  let learnerToken: string;

  beforeAll(async () => {
    let jwtService: UserTestApp["jwtService"];
    ({ app, userRepo, jwtService } = await createUserTestApp());

    learner = generateUser({ enabledModules: [ModuleKey.POMODORO] });
    learnerToken = await jwtService.sign({ sub: learner.id });
  });

  beforeEach(async () => {
    await userRepo.save({ ...learner });
  });

  afterAll(async () => await app.close());

  afterEach(() => userRepo.reset());

  const authHeader = () => ({ Authorization: `Bearer ${learnerToken}` });

  describe("GET /api/v1/preferences/modules", () => {
    test("Should return every capability in the catalog with its state and stage", async () => {
      const response = await request(app.getHttpServer())
        .get("/api/v1/preferences/modules")
        .set(authHeader())
        .expect(200);

      for (const definition of CAPABILITY_CATALOG) {
        expect(response.body.capabilities[definition.key]).toEqual({
          state: expect.any(String),
          stage: definition.stage,
        });
      }
    });

    test("Should resolve capabilities from the learner's stored modules", async () => {
      const response = await request(app.getHttpServer())
        .get("/api/v1/preferences/modules")
        .set(authHeader())
        .expect(200);

      expect(response.body.enabledModules).toEqual([ModuleKey.POMODORO]);
      expect(response.body.capabilities[CapabilityKey.POMODORO].state).toBe(
        CapabilityState.ENABLED,
      );
      expect(response.body.capabilities[CapabilityKey.POMODORO_PATH_FOCUS].state).toBe(
        CapabilityState.DISABLED,
      );
    });
  });

  describe("PATCH /api/v1/preferences/modules", () => {
    test("Should return capabilities that follow the new modules", async () => {
      const response = await request(app.getHttpServer())
        .patch("/api/v1/preferences/modules")
        .set(authHeader())
        .send({ enabledModules: [ModuleKey.LEARNING_PATHS] })
        .expect(200);

      expect(response.body.capabilities[CapabilityKey.LEARNING_PATHS].state).toBe(
        CapabilityState.ENABLED,
      );
      expect(response.body.capabilities[CapabilityKey.POMODORO].state).toBe(
        CapabilityState.DISABLED,
      );
    });
  });

  describe("POST /api/v1/preferences/reset", () => {
    test("Should return every module enabled again", async () => {
      const response = await request(app.getHttpServer())
        .post("/api/v1/preferences/reset")
        .set(authHeader())
        .expect(200);

      for (const module of DEFAULT_ENABLED_MODULES) {
        expect(response.body.capabilities[module].state).toBe(CapabilityState.ENABLED);
      }
    });
  });

  describe("GET /api/v1/preferences/intake", () => {
    test("Should return the learner's stored answers", async () => {
      const intake = generateIntakeAnswers();
      await userRepo.save({ ...learner, intake });

      const response = await request(app.getHttpServer())
        .get("/api/v1/preferences/intake")
        .set(authHeader())
        .expect(200);

      expect(response.body).toEqual({ intake });
    });

    test("Should return no answers when the learner skipped the intake", async () => {
      const response = await request(app.getHttpServer())
        .get("/api/v1/preferences/intake")
        .set(authHeader())
        .expect(200);

      expect(response.body).toEqual({ intake: null });
    });
  });

  describe("PUT /api/v1/preferences/intake", () => {
    const confirmedSetup = () => ({
      intake: generateIntakeAnswers(),
      enabledModules: [ModuleKey.LEARNING_PATHS],
      weeklyGoalMinutes: generateWeeklyGoalMinutes(),
    });

    test("Should store the confirmed setup and return it with capabilities", async () => {
      const setup = confirmedSetup();

      const response = await request(app.getHttpServer())
        .put("/api/v1/preferences/intake")
        .set(authHeader())
        .send(setup)
        .expect(200);

      expect(response.body.intake).toEqual(setup.intake);
      expect(response.body.enabledModules).toEqual(setup.enabledModules);
      expect(response.body.weeklyGoalMinutes).toBe(setup.weeklyGoalMinutes);
      expect(response.body.capabilities[CapabilityKey.LEARNING_PATHS].state).toBe(
        CapabilityState.ENABLED,
      );
      const stored = await userRepo.findById(learner.id);
      expect(stored!.intake).toEqual(setup.intake);
      expect(stored!.appearance.weeklyGoalMinutes).toBe(setup.weeklyGoalMinutes);
    });

    test("Should reject a setup without answers", async () => {
      const { enabledModules, weeklyGoalMinutes } = confirmedSetup();

      await request(app.getHttpServer())
        .put("/api/v1/preferences/intake")
        .set(authHeader())
        .send({ enabledModules, weeklyGoalMinutes })
        .expect(400);
    });

    test("Should reject a weekly goal outside the allowed range", async () => {
      const { intake, enabledModules } = confirmedSetup();

      await request(app.getHttpServer())
        .put("/api/v1/preferences/intake")
        .set(authHeader())
        .send({ intake, enabledModules, weeklyGoalMinutes: WEEKLY_GOAL_MINUTES_RANGE.MAX + 1 })
        .expect(400);
    });
  });

  describe("GET /api/v1/preferences/last-seen-version", () => {
    test("Should return no version for a learner who never saw one", async () => {
      const response = await request(app.getHttpServer())
        .get("/api/v1/preferences/last-seen-version")
        .set(authHeader())
        .expect(200);

      expect(response.body).toEqual({ lastSeenVersion: null });
    });
  });

  describe("PATCH /api/v1/preferences/last-seen-version", () => {
    test("Should remember the version and return it", async () => {
      const seenVersion = faker.system.semver();

      const response = await request(app.getHttpServer())
        .patch("/api/v1/preferences/last-seen-version")
        .set(authHeader())
        .send({ lastSeenVersion: seenVersion })
        .expect(200);

      expect(response.body).toEqual({ lastSeenVersion: seenVersion });
      const stored = await userRepo.findById(learner.id);
      expect(stored!.lastSeenVersion).toBe(seenVersion);
    });

    test("Should accept a pre-release version", async () => {
      const candidateNumber = faker.number.int({ min: 1, max: 9 });
      const releaseCandidate = `${faker.system.semver()}-rc.${candidateNumber}`;

      await request(app.getHttpServer())
        .patch("/api/v1/preferences/last-seen-version")
        .set(authHeader())
        .send({ lastSeenVersion: releaseCandidate })
        .expect(200);
    });

    test("Should reject a value that isn't a version", async () => {
      await request(app.getHttpServer())
        .patch("/api/v1/preferences/last-seen-version")
        .set(authHeader())
        .send({ lastSeenVersion: faker.lorem.word() })
        .expect(400);

      const stored = await userRepo.findById(learner.id);
      expect(stored!.lastSeenVersion).toBeNull();
    });

    test("Should reject a request without a version", async () => {
      await request(app.getHttpServer())
        .patch("/api/v1/preferences/last-seen-version")
        .set(authHeader())
        .send({})
        .expect(400);
    });
  });

  describe("POST /api/v1/preferences/intake/preview", () => {
    test("Should return the setup composed from the answers", async () => {
      const intake = generateIntakeAnswers();

      const response = await request(app.getHttpServer())
        .post("/api/v1/preferences/intake/preview")
        .set(authHeader())
        .send(intake)
        .expect(200);

      expect(response.body).toEqual(composeSetup(intake));
    });

    test("Should not change the learner's stored setup", async () => {
      await request(app.getHttpServer())
        .post("/api/v1/preferences/intake/preview")
        .set(authHeader())
        .send(generateIntakeAnswers())
        .expect(200);

      const stored = await userRepo.findById(learner.id);
      expect(stored!.enabledModules).toEqual(learner.enabledModules);
      expect(stored!.intake).toEqual(learner.intake);
    });

    test("Should reject answers without any goal", async () => {
      const { studyStyle } = generateIntakeAnswers();

      await request(app.getHttpServer())
        .post("/api/v1/preferences/intake/preview")
        .set(authHeader())
        .send({ goals: [], studyStyle })
        .expect(400);
    });

    test("Should reject a goal the intake doesn't offer", async () => {
      const { studyStyle } = generateIntakeAnswers();
      const unknownGoal = ModuleKey.POMODORO;

      await request(app.getHttpServer())
        .post("/api/v1/preferences/intake/preview")
        .set(authHeader())
        .send({ goals: [unknownGoal], studyStyle })
        .expect(400);
    });
  });
});
