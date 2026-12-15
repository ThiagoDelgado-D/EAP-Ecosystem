import { Controller, Get } from "@nestjs/common";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { Test } from "@nestjs/testing";
import request from "supertest";
import { sendContentSecurityPolicy } from "./content-security-policy.js";

@Controller()
class LearnerDataController {
  @Get("api/v1/resources")
  resources() {
    return [{ title: "Intro to SQL" }];
  }
}

const directivesOf = (policy: string): Map<string, string[]> =>
  new Map(
    policy.split(";").map((directive) => {
      const [name, ...sources] = directive.trim().split(/\s+/);
      return [name, sources];
    }),
  );

describe("sendContentSecurityPolicy", () => {
  let app: NestExpressApplication;
  let policy: Map<string, string[]>;

  beforeAll(async () => {
    const module = await Test.createTestingModule({ controllers: [LearnerDataController] }).compile();
    app = module.createNestApplication<NestExpressApplication>();
    app.use(sendContentSecurityPolicy);
    await app.init();
    const response = await request(app.getHttpServer()).get("/api/v1/resources");
    policy = directivesOf(response.headers["content-security-policy"]);
  });

  afterAll(async () => await app.close());

  test("should run only the app's own scripts, with no inline code", () => {
    expect(policy.get("script-src")).toEqual(["'self'"]);
  });

  test("should keep fonts, sounds and requests to the app's own origin", () => {
    expect(policy.get("font-src")).toEqual(["'self'"]);
    expect(policy.get("media-src")).toEqual(["'self'"]);
    expect(policy.get("connect-src")).toEqual(["'self'"]);
  });

  test("should load images from other sites only over https, for resource thumbnails", () => {
    expect(policy.get("img-src")).toEqual(["'self'", "data:", "https:"]);
  });

  test("should allow no plugins, no base for links but the app's own and no embedding in another page", () => {
    expect(policy.get("object-src")).toEqual(["'none'"]);
    expect(policy.get("base-uri")).toEqual(["'self'"]);
    expect(policy.get("frame-ancestors")).toEqual(["'none'"]);
  });

  test("should name no other host", () => {
    const hosts = [...policy.values()].flat().filter((source) => !/^('[a-z-]+'|[a-z]+:)$/.test(source));

    expect(hosts).toEqual([]);
  });
});
