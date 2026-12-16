import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  Param,
  Patch,
  Post,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
} from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import { RATE_LIMITS } from "../rate-limit/rate-limits.js";
import type {
  EntitlementsProvider,
  ModuleKey,
  ISessionRepository,
  IUserRepository,
} from "@user/domain";
import {
  completeOnboarding,
  getActiveSessions,
  revokeSession,
  revokeAllOtherSessions,
  refreshSession,
  signOut,
} from "@user/application";
import {
  BaseError,
  type CryptoService,
  type JwtService,
  type UUID,
} from "domain-lib";
import { CompleteOnboardingDto } from "./dto/request/complete-onboarding.dto.js";
import { toHttpException } from "../errors/domain-error-mapper.js";
import { EnvironmentService } from "../config/environment.service.js";
import { JwtAuthGuard } from "../auth/jwt-auth.guard.js";
import { CurrentUserId } from "../auth/current-user-id.decorator.js";
import { clientIp, readCookie } from "./request-details.js";
import { REFRESH_COOKIE } from "./refresh-cookie.js";
import type { Response, Request } from "express";

@Controller("api/v1/auth")
export class AuthController {
  constructor(
    @Inject("IUserRepository") private readonly userRepository: IUserRepository,
    @Inject("ISessionRepository")
    private readonly sessionRepository: ISessionRepository,
    @Inject("ICryptoService") private readonly cryptoService: CryptoService,
    @Inject("IJwtService") private readonly jwtService: JwtService,
    @Inject("IEntitlementsProvider")
    private readonly entitlementsProvider: EntitlementsProvider,
    private readonly env: EnvironmentService,
  ) {}

  @UseGuards(JwtAuthGuard)
  @Patch("onboarding")
  @HttpCode(200)
  async completeOnboarding(
    @Body() dto: CompleteOnboardingDto,
    @CurrentUserId() userId: UUID,
  ) {
    const result = await completeOnboarding(
      {
        userRepository: this.userRepository,
        entitlementsProvider: this.entitlementsProvider,
      },
      {
        userId,
        firstName: dto.firstName,
        enabledModules: dto.enabledModules as ModuleKey[],
        intake: dto.intake,
        weeklyGoalMinutes: dto.weeklyGoalMinutes,
      },
    );

    if (result instanceof BaseError) toHttpException(result);
    return result.user;
  }

  @Post("refresh")
  @Throttle({ default: RATE_LIMITS.AUTH_SESSION })
  @HttpCode(200)
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const rawRefreshToken = readCookie(req, REFRESH_COOKIE.name);
    if (!rawRefreshToken) throw new UnauthorizedException();

    const result = await refreshSession(
      {
        sessionRepository: this.sessionRepository,
        userRepository: this.userRepository,
        cryptoService: this.cryptoService,
        jwtService: this.jwtService,
        entitlementsProvider: this.entitlementsProvider,
      },
      {
        secret: this.env.refreshTokenSecret,
        graceSeconds: this.env.refreshTokenGraceSeconds,
      },
      {
        rawRefreshToken,
        ipAddress: clientIp(req),
        userAgent: req.headers["user-agent"] ?? null,
      },
    );

    if (result instanceof BaseError) throw toHttpException(result);

    res.cookie(REFRESH_COOKIE.name, result.refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: REFRESH_COOKIE.path,
      maxAge: 30 * 24 * 60 * 60 * 1000,
    });

    return { accessToken: result.accessToken, user: result.user };
  }

  @Post("sign-out")
  @HttpCode(204)
  async signOut(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    const rawRefreshToken = readCookie(req, REFRESH_COOKIE.name);

    try {
      if (rawRefreshToken) {
        await signOut(
          {
            sessionRepository: this.sessionRepository,
            cryptoService: this.cryptoService,
          },
          { rawRefreshToken },
        );
      }
    } finally {
      res.clearCookie(REFRESH_COOKIE.name, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "strict",
        path: REFRESH_COOKIE.path,
      });
    }
  }

  @UseGuards(JwtAuthGuard)
  @Get("sessions")
  async getSessions(@Req() req: Request, @CurrentUserId() userId: UUID) {
    const rawRefreshToken = readCookie(req, REFRESH_COOKIE.name);
    const currentHash = rawRefreshToken
      ? await this.cryptoService.hashToken(rawRefreshToken)
      : null;
    const currentSession = currentHash
      ? await this.sessionRepository.findByRefreshTokenHash(currentHash)
      : null;
    const currentSessionId = currentSession?.id ?? null;

    const { sessions } = await getActiveSessions(
      { sessionRepository: this.sessionRepository },
      { userId },
    );

    return sessions.map((s) => ({
      ...s,
      isCurrent: s.id === currentSessionId,
    }));
  }

  @UseGuards(JwtAuthGuard)
  @Delete("sessions/:id")
  @HttpCode(204)
  async revokeOne(
    @Param("id") sessionId: string,
    @CurrentUserId() userId: UUID,
  ): Promise<void> {
    const result = await revokeSession(
      { sessionRepository: this.sessionRepository },
      { userId, sessionId },
    );
    if (result instanceof BaseError) toHttpException(result);
  }

  @UseGuards(JwtAuthGuard)
  @Delete("sessions")
  @HttpCode(204)
  async revokeAllOthers(
    @Req() req: Request,
    @CurrentUserId() userId: UUID,
  ): Promise<void> {
    const rawRefreshToken = readCookie(req, REFRESH_COOKIE.name);
    if (!rawRefreshToken) throw new UnauthorizedException();

    const currentHash = await this.cryptoService.hashToken(rawRefreshToken);
    const currentSession =
      await this.sessionRepository.findByRefreshTokenHash(currentHash);
    if (!currentSession) throw new UnauthorizedException();

    await revokeAllOtherSessions(
      { sessionRepository: this.sessionRepository },
      { userId, currentSessionId: currentSession.id },
    );
  }
}
