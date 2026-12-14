import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import { createUserTestApp } from "./user-module.fixture.js";

const NOT_FOUND = 404;
const UNAUTHORIZED = 401;

describe("sign-in routes in the desktop deployment", () => {
  let app: INestApplication;

  beforeAll(async () => {
    ({ app } = await createUserTestApp([], { isDesktop: true }));
  });

  afterAll(async () => await app.close());

  test.each([
    ["post", "/api/v1/auth/request-sign-in"],
    ["post", "/api/v1/auth/verify-sign-in"],
    ["get", "/api/v1/auth/google"],
    ["get", "/api/v1/auth/google/callback"],
  ] as const)("should not serve %s %s", async (method, path) => {
    await request(app.getHttpServer())[method](path).expect(NOT_FOUND);
  });

  test("should still refresh a session, which needs its cookie", async () => {
    await request(app.getHttpServer()).post("/api/v1/auth/refresh").expect(UNAUTHORIZED);
  });
});
