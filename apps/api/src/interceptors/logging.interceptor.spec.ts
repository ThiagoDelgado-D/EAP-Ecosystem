import {
  Body,
  Controller,
  Get,
  HttpCode,
  Logger,
  Post,
  type INestApplication,
} from "@nestjs/common";
import { APP_INTERCEPTOR } from "@nestjs/core";
import { Test } from "@nestjs/testing";
import { jest } from "@jest/globals";
import { faker } from "@faker-js/faker";
import request from "supertest";
import { LoggingInterceptor } from "./logging.interceptor.js";

const SIGN_IN_CODE = faker.string.numeric({
  length: 6,
  allowLeadingZeros: false,
});
const LEARNER_EMAIL = "ana.muñoz@example.com";
const GOOGLE_AUTHORIZATION_CODE = faker.string.alphanumeric(40);
const GOOGLE_STATE = faker.string.alphanumeric(24);

@Controller("auth")
class SignInController {
  @Post("verify-sign-in")
  @HttpCode(200)
  verify(@Body() _body: { email: string; code: string }) {
    return { signedIn: true };
  }

  @Get("google/callback")
  googleCallback() {
    return { signedIn: true };
  }
}

describe("LoggingInterceptor", () => {
  let app: INestApplication;
  let loggedLines: string[];

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [SignInController],
      providers: [{ provide: APP_INTERCEPTOR, useClass: LoggingInterceptor }],
    }).compile();

    app = module.createNestApplication({ logger: false });
    await app.init();
  });

  beforeEach(() => {
    loggedLines = [];
    for (const level of ["log", "debug", "verbose", "warn", "error"] as const) {
      jest
        .spyOn(Logger.prototype, level)
        .mockImplementation((message: unknown) => {
          loggedLines.push(String(message));
        });
    }
  });

  afterEach(() => jest.restoreAllMocks());

  afterAll(async () => await app.close());

  test("should keep a request body out of the log", async () => {
    await request(app.getHttpServer())
      .post("/auth/verify-sign-in")
      .send({ email: LEARNER_EMAIL, code: SIGN_IN_CODE });

    const log = loggedLines.join("\n");
    expect(log).not.toContain(SIGN_IN_CODE);
    expect(log).not.toContain(LEARNER_EMAIL);
  });

  test("should log the method, route, status and timing of a request", async () => {
    await request(app.getHttpServer())
      .post("/auth/verify-sign-in")
      .send({
        email: faker.internet.email({ firstName: "João" }),
        code: faker.string.numeric(6),
      });

    expect(loggedLines).toEqual([
      expect.stringMatching(/POST.*\/auth\/verify-sign-in/),
      expect.stringMatching(/200.*\/auth\/verify-sign-in.*\+\d+ms/),
    ]);
  });

  test("should keep a query string out of the log", async () => {
    await request(app.getHttpServer())
      .get("/auth/google/callback")
      .query({ code: GOOGLE_AUTHORIZATION_CODE, state: GOOGLE_STATE });

    const log = loggedLines.join("\n");
    expect(log).toContain("/auth/google/callback");
    expect(log).not.toContain(GOOGLE_AUTHORIZATION_CODE);
    expect(log).not.toContain(GOOGLE_STATE);
  });
});
