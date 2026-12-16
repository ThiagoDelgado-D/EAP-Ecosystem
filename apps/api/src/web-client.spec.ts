import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Controller, Get } from "@nestjs/common";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { Test } from "@nestjs/testing";
import request from "supertest";
import { DESKTOP_DEPLOYMENT, SERVER_DEPLOYMENT } from "./shell-secrets.js";
import {
  DEPLOYMENT_DESCRIPTOR_NAME,
  IndexWithoutHeadError,
  serveWebClient,
  withDeploymentDescriptor,
} from "./web-client.js";

const INDEX_HTML = "<html><head><title>Cauce</title></head><body><app-root></app-root></body></html>";
const descriptorFor = (deployment: string) =>
  `<meta name="${DEPLOYMENT_DESCRIPTOR_NAME}" content="${deployment}">`;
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
    serveWebClient(app, webDist, DESKTOP_DEPLOYMENT);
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

  it("should answer a page the client routes with its index, telling it the deployment", async () => {
    const response = await request(app.getHttpServer())
      .get("/resources/today")
      .set("Accept", "text/html");

    expect(response.status).toBe(200);
    expect(response.headers["content-type"]).toMatch(/^text\/html/);
    expect(response.text).toContain("<app-root></app-root>");
    expect(response.text).toContain(descriptorFor(DESKTOP_DEPLOYMENT));
  });

  it("should tell the deployment on the app's first page too", async () => {
    const response = await request(app.getHttpServer()).get("/").set("Accept", "text/html");

    expect(response.text).toContain(descriptorFor(DESKTOP_DEPLOYMENT));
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
    expect(response.text).not.toContain("<app-root>");
  });

  it("should leave a request that doesn't ask for a page to the API", async () => {
    const response = await request(app.getHttpServer())
      .get("/health")
      .set("Accept", "application/json");

    expect(response.body).toEqual(API_ANSWER);
  });
});

describe("withDeploymentDescriptor", () => {
  it("should write the deployment inside the page's head", () => {
    const page = withDeploymentDescriptor(INDEX_HTML, SERVER_DEPLOYMENT);

    expect(page).toContain(`${descriptorFor(SERVER_DEPLOYMENT)}\n</head>`);
  });

  it("should refuse an index without a head instead of serving it without the deployment", () => {
    expect(() => withDeploymentDescriptor("<app-root></app-root>", DESKTOP_DEPLOYMENT)).toThrow(
      expect.objectContaining({ name: new IndexWithoutHeadError().name }),
    );
  });
});
