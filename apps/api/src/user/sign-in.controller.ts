import {
  Body,
  Controller,
  Get,
  HttpCode,
  Inject,
  Post,
  Query,
  Redirect,
  Req,
  Res,
} from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import { RATE_LIMITS } from "../rate-limit/rate-limits.js";
import { randomBytes } from "node:crypto";
import type {
  EmailService,
  EntitlementsProvider,
  IIdentityRepository,
  ISessionRepository,
  ISignInChallengeRepository,
  IUserRepository,
} from "@user/domain";
import {
  requestSignIn,
  verifySignIn,
  handleGoogleOAuth,
  GoogleOAuthError,
} from "@user/application";
import {
  BaseError,
  TooManyRequestsError,
  type CryptoService,
  type JwtService,
} from "domain-lib";
import { RequestSignInDto } from "./dto/request/request-sign-in.dto.js";
import { VerifySignInDto } from "./dto/request/verify-sign-in.dto.js";
import { toHttpException } from "../errors/domain-error-mapper.js";
import { EnvironmentService } from "../config/environment.service.js";
import { clientIp, readCookie } from "./request-details.js";
import { REFRESH_COOKIE } from "./refresh-cookie.js";
import type { Response, Request } from "express";

const GOOGLE_OAUTH_STATE_COOKIE = "google_oauth_state";

@Controller("api/v1/auth")
export class SignInController {
  constructor(
    @Inject("IUserRepository") private readonly userRepository: IUserRepository,
    @Inject("IIdentityRepository")
    private readonly identityRepository: IIdentityRepository,
    @Inject("ISignInChallengeRepository")
    private readonly signInChallengeRepository: ISignInChallengeRepository,
    @Inject("ISessionRepository")
    private readonly sessionRepository: ISessionRepository,
    @Inject("ICryptoService") private readonly cryptoService: CryptoService,
    @Inject("IJwtService") private readonly jwtService: JwtService,
    @Inject("IEmailService") private readonly emailService: EmailService,
    @Inject("IEntitlementsProvider")
    private readonly entitlementsProvider: EntitlementsProvider,
    private readonly env: EnvironmentService,
  ) {}

  @Post("request-sign-in")
  @Throttle({ default: RATE_LIMITS.REQUEST_SIGN_IN })
  @HttpCode(204)
  async requestSignIn(
    @Body() dto: RequestSignInDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    const result = await requestSignIn(
      {
        userRepository: this.userRepository,
        signInChallengeRepository: this.signInChallengeRepository,
        cryptoService: this.cryptoService,
        emailService: this.emailService,
      },
      { email: dto.email },
    );
    if (!(result instanceof TooManyRequestsError)) return;

    res.setHeader("Retry-After", String(result.context.retryAfterSeconds));
    toHttpException(result);
  }

  @Post("verify-sign-in")
  @Throttle({ default: RATE_LIMITS.VERIFY_SIGN_IN })
  @HttpCode(200)
  async verifySignIn(
    @Body() dto: VerifySignInDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await verifySignIn(
      {
        userRepository: this.userRepository,
        identityRepository: this.identityRepository,
        signInChallengeRepository: this.signInChallengeRepository,
        sessionRepository: this.sessionRepository,
        cryptoService: this.cryptoService,
        jwtService: this.jwtService,
        emailService: this.emailService,
        entitlementsProvider: this.entitlementsProvider,
      },
      {
        email: dto.email,
        code: dto.code,
        ipAddress: clientIp(req),
        userAgent: req.headers["user-agent"] ?? null,
      },
    );
    if (result instanceof BaseError) toHttpException(result);

    res.cookie(REFRESH_COOKIE.name, result.refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: REFRESH_COOKIE.path,
      maxAge: 30 * 24 * 60 * 60 * 1000,
    });

    return { accessToken: result.accessToken, user: result.user };
  }

  @Get("google")
  @Throttle({ default: RATE_LIMITS.AUTH_SESSION })
  @Redirect()
  initiateGoogleOAuth(@Res({ passthrough: true }) res: Response) {
    const state = randomBytes(32).toString("hex");
    res.cookie(GOOGLE_OAUTH_STATE_COOKIE, state, {
      httpOnly: true,
      secure: this.env.isProduction,
      sameSite: "lax",
      path: "/api/v1/auth/google",
      maxAge: 10 * 60 * 1000,
    });

    const params = new URLSearchParams({
      client_id: this.env.googleClientId,
      redirect_uri: this.env.googleRedirectUri,
      response_type: "code",
      scope: "openid email profile",
      access_type: "offline",
      state,
    });
    return {
      url: `https://accounts.google.com/o/oauth2/v2/auth?${params}`,
      statusCode: 302,
    };
  }

  @Get("google/callback")
  @Throttle({ default: RATE_LIMITS.AUTH_SESSION })
  async googleCallback(
    @Req() req: Request,
    @Query("code") code: string,
    @Query("state") state: string,
    @Res() res: Response,
  ): Promise<void> {
    const expectedState = readCookie(req, GOOGLE_OAUTH_STATE_COOKIE);
    res.clearCookie(GOOGLE_OAUTH_STATE_COOKIE, {
      httpOnly: true,
      secure: this.env.isProduction,
      sameSite: "lax",
      path: "/api/v1/auth/google",
    });

    if (!code) {
      res.redirect(`${this.env.webHost}/auth/sign-in?error=oauth_cancelled`);
      return;
    }

    if (!state || !expectedState || state !== expectedState) {
      res.redirect(
        `${this.env.webHost}/auth/sign-in?error=oauth_state_mismatch`,
      );
      return;
    }

    const result = await handleGoogleOAuth(
      {
        userRepository: this.userRepository,
        identityRepository: this.identityRepository,
        sessionRepository: this.sessionRepository,
        cryptoService: this.cryptoService,
        jwtService: this.jwtService,
        entitlementsProvider: this.entitlementsProvider,
      },
      {
        clientId: this.env.googleClientId,
        clientSecret: this.env.googleClientSecret,
        redirectUrl: this.env.googleRedirectUri,
      },
      {
        code,
        ipAddress: clientIp(req),
        userAgent: req.headers["user-agent"] ?? null,
      },
    );

    if (result instanceof GoogleOAuthError) {
      res.redirect(`${this.env.webHost}/auth/sign-in?error=oauth_failed`);
      return;
    }

    res.cookie(REFRESH_COOKIE.name, result.refreshToken, {
      httpOnly: true,
      secure: this.env.isProduction,
      sameSite: "strict",
      path: REFRESH_COOKIE.path,
      maxAge: 30 * 24 * 60 * 60 * 1000,
    });

    const params = new URLSearchParams({
      access_token: result.accessToken,
      user_id: result.user.id,
      email: result.user.email ?? "",
      first_name: result.user.firstName,
      last_name: result.user.lastName ?? "",
      enabled_modules: result.user.enabledModules.join(","),
      onboarding: String(!result.user.onboardingCompleted),
    });

    res.redirect(`${this.env.webHost}/auth/callback#${params}`);
  }
}
