import { Test } from "@nestjs/testing";
import {
  Controller,
  Get,
  HttpStatus,
  PayloadTooLargeException,
  UnauthorizedException,
  type INestApplication,
} from "@nestjs/common";
import { format } from "node:util";
import { faker } from "@faker-js/faker";
import { jest } from "@jest/globals";
import request from "supertest";
import { TooManyRequestsError, UnauthorizedError, UnexpectedError } from "domain-lib";
import { GlobalExceptionFilter } from "./http-exception-filter.js";
import { ApiErrorException } from "../errors/api-error-exception.js";

const RETRY_AFTER_SECONDS = 42;
const REFRESH_TOKEN = faker.string.alphanumeric(48);
const SIGN_IN_CODE = faker.string.numeric({
  length: 6,
  allowLeadingZeros: false,
});

@Controller("test")
class TestController {
  @Get("api-error")
  throwApiError() {
    throw new ApiErrorException(
      new TooManyRequestsError(RETRY_AFTER_SECONDS),
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }

  @Get("unauthorized")
  throwUnauthorized() {
    throw new UnauthorizedException();
  }

  @Get("payload-too-large")
  throwPayloadTooLarge() {
    throw new PayloadTooLargeException();
  }

  @Get("unknown-error")
  throwUnknown() {
    throw new Error("unexpected");
  }

  @Get("failed-query")
  throwFailedQuery() {
    throw Object.assign(new Error("the session update failed"), {
      parameters: [REFRESH_TOKEN],
    });
  }

  @Get("thrown-value")
  throwValue() {
    throw {
      email: faker.internet.email({ firstName: "Lucía" }),
      code: SIGN_IN_CODE,
    };
  }
}

describe("GlobalExceptionFilter", () => {
  let app: INestApplication;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [TestController],
    }).compile();

    app = module.createNestApplication();
    app.useGlobalFilters(new GlobalExceptionFilter());
    await app.init();
  });

  afterAll(async () => await app.close());

  it("should send an API error's body with its status", () => {
    return request(app.getHttpServer())
      .get("/test/api-error")
      .expect(HttpStatus.TOO_MANY_REQUESTS)
      .expect({
        error: new TooManyRequestsError().name,
        retryAfterSeconds: RETRY_AFTER_SECONDS,
      });
  });

  it("should turn the framework's 401 into UNAUTHORIZED_ERROR", () => {
    return request(app.getHttpServer())
      .get("/test/unauthorized")
      .expect(HttpStatus.UNAUTHORIZED)
      .expect({ error: new UnauthorizedError().name });
  });

  it("should keep the status of an unmapped HttpException and send UNEXPECTED_ERROR", () => {
    return request(app.getHttpServer())
      .get("/test/payload-too-large")
      .expect(HttpStatus.PAYLOAD_TOO_LARGE)
      .expect({ error: new UnexpectedError().name });
  });

  it("should return 500 with UNEXPECTED_ERROR for unknown errors", () => {
    return request(app.getHttpServer())
      .get("/test/unknown-error")
      .expect(HttpStatus.INTERNAL_SERVER_ERROR)
      .expect({ error: new UnexpectedError().name });
  });

  describe("when it logs an unknown error", () => {
    let loggedText: string;

    beforeEach(() => {
      loggedText = "";
      jest.spyOn(console, "error").mockImplementation((...args: unknown[]) => {
        loggedText += format(...args);
      });
    });

    afterEach(() => jest.restoreAllMocks());

    it("should keep the data attached to the error out of the log", async () => {
      await request(app.getHttpServer()).get("/test/failed-query");

      expect(loggedText).toContain("the session update failed");
      expect(loggedText).not.toContain(REFRESH_TOKEN);
    });

    it("should keep a thrown value that is not an Error out of the log", async () => {
      await request(app.getHttpServer()).get("/test/thrown-value");

      expect(loggedText).not.toContain(SIGN_IN_CODE);
    });
  });
});
