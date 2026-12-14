import { Controller, Get } from "@nestjs/common";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { Test } from "@nestjs/testing";
import type { AddressInfo } from "node:net";
import request from "supertest";
import { ForbiddenError } from "domain-lib";
import { DESKTOP_HOST, rejectForeignHost } from "./desktop-host.js";

const OK = 200;
const FORBIDDEN = new ForbiddenError();

@Controller("api/v1/answers")
class AnswersController {
  @Get()
  answer() {
    return { served: true };
  }
}

describe("rejectForeignHost", () => {
  let app: NestExpressApplication;
  let port: number;

  beforeAll(async () => {
    const module = await Test.createTestingModule({ controllers: [AnswersController] }).compile();
    app = module.createNestApplication<NestExpressApplication>();
    app.use(rejectForeignHost);
    await app.listen(0, DESKTOP_HOST);
    ({ port } = app.getHttpServer().address() as AddressInfo);
  });

  afterAll(async () => await app.close());

  const getWithHost = (host: string) =>
    request(`http://${DESKTOP_HOST}:${port}`).get("/api/v1/answers").set("Host", host);

  test("should serve a request for the app's own address and port", async () => {
    await getWithHost(`${DESKTOP_HOST}:${port}`).expect(OK);
  });

  test.each([
    ["a site whose name resolves to the computer", () => `rebinding-site.example:${port}`],
    ["the computer's name instead of its address", () => `localhost:${port}`],
    ["another port on the computer", () => `${DESKTOP_HOST}:${port + 1}`],
    ["the address without its port", () => DESKTOP_HOST],
  ])("should refuse a request for %s", async (_scenario, hostFor) => {
    const response = await getWithHost(hostFor()).expect(FORBIDDEN.statusCode);

    expect(response.body).toEqual({ error: FORBIDDEN.name });
  });
});
