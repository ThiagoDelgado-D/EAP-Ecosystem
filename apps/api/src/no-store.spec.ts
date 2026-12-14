import { Controller, Get } from "@nestjs/common";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { Test } from "@nestjs/testing";
import request from "supertest";
import { sendApiResponsesUncached } from "./no-store.js";

@Controller()
class LearnerDataController {
  @Get("api/v1/resources")
  resources() {
    return [{ title: "Intro to SQL" }];
  }

  @Get("health")
  health() {
    return { status: "ok" };
  }
}

describe("sendApiResponsesUncached", () => {
  let app: NestExpressApplication;

  beforeAll(async () => {
    const module = await Test.createTestingModule({ controllers: [LearnerDataController] }).compile();
    app = module.createNestApplication<NestExpressApplication>();
    app.use(sendApiResponsesUncached);
    await app.init();
  });

  afterAll(async () => await app.close());

  test("should tell the browser not to store an API response", async () => {
    const response = await request(app.getHttpServer()).get("/api/v1/resources");

    expect(response.headers["cache-control"]).toBe("no-store");
  });

  test("should leave caching of anything outside the API as it was", async () => {
    const response = await request(app.getHttpServer()).get("/health");

    expect(response.headers["cache-control"]).toBeUndefined();
  });
});
