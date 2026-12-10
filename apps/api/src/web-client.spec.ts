import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Controller, Get } from "@nestjs/common";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { Test } from "@nestjs/testing";
import request from "supertest";
import { serveWebClient } from "./web-client.js";

const INDEX_HTML = "<app-root></app-root>";
const BUNDLE_JS = "bootstrapApplication();";
const API_ANSWER = { served: "by the API" };

@Controller("api/v1/answers")
class AnswersController {
  @Get()
  answer() {
    return API_ANSWER;
  }
}

@Controller("health")
class HealthCheckController {
  @Get()
  check() {
    return API_ANSWER;
  }
}

describe("serveWebClient", () => {
  let app: NestExpressApplication;
  let webDist: string;

  beforeAll(async () => {
    webDist = mkdtempSync(join(tmpdir(), "cauce-web-"));
    writeFileSync(join(webDist, "index.html"), INDEX_HTML);
    writeFileSync(join(webDist, "main.js"), BUNDLE_JS);

    const module = await Test.createTestingModule({
      controllers: [AnswersController, HealthCheckController],
    }).compile();
    app = module.createNestApplication<NestExpressApplication>();
    serveWebClient(app, webDist);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
    rmSync(webDist, { recursive: true, force: true });
  });

  it("should serve the web client's files", async () => {
    const response = await request(app.getHttpServer()).get("/main.js");

    expect(response.status).toBe(200);
    expect(response.text).toBe(BUNDLE_JS);
  });

  it("should answer a page the client routes with its index", async () => {
    const response = await request(app.getHttpServer())
      .get("/resources/today")
      .set("Accept", "text/html");

    expect(response.status).toBe(200);
    expect(response.text).toBe(INDEX_HTML);
  });

  it("should leave API routes to the API", async () => {
    const response = await request(app.getHttpServer())
      .get("/api/v1/answers")
      .set("Accept", "text/html");

    expect(response.body).toEqual(API_ANSWER);
  });

  it("should answer an unknown API route with a 404 instead of the index", async () => {
    const response = await request(app.getHttpServer())
      .get("/api/v1/missing")
      .set("Accept", "text/html");

    expect(response.status).toBe(404);
    expect(response.text).not.toBe(INDEX_HTML);
  });

  it("should leave a request that doesn't ask for a page to the API", async () => {
    const response = await request(app.getHttpServer())
      .get("/health")
      .set("Accept", "application/json");

    expect(response.body).toEqual(API_ANSWER);
  });
});
