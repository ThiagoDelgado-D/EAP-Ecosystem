import { fileURLToPath } from "url";
import { Module } from "@nestjs/common";
import { getRepositoryToken, TypeOrmModule } from "@nestjs/typeorm";
import {
  IdentityEntity,
  SessionEntity,
  SignInChallengeEntity,
  TypeOrmIdentityRepository,
  TypeOrmSessionRepository,
  TypeOrmSignInChallengeRepository,
  TypeOrmUserRepository,
  UserEntity,
} from "@user/infrastructure";
import {
  LearningPathEntity,
  LearningResourceEntity,
} from "@learning-resource/infrastructure";
import { PomodoroSessionEntity } from "@pomodoro/infrastructure";
import { AuthController } from "./auth.controller.js";
import { PreferencesController } from "./preferences.controller.js";
import { TypeOrmAccountStatsAdapter } from "./typeorm-account-stats-adapter.js";
import {
  CryptoServiceImpl,
  EmailServiceImpl,
  JwtServiceImpl,
  type SmtpConfig,
} from "infrastructure-lib";
import nodemailer from "nodemailer";
import {
  CAUCE_EMAIL_DECLARATIONS,
  CAUCE_EMAIL_GLOBALS,
} from "../email-templates.js";
import { UnavailableEmailService } from "./unavailable-email.service.js";
import { EnvironmentService } from "../config/environment.service.js";
import { EntitlementsModule } from "../entitlements/entitlements.module.js";

@Module({
  imports: [
    EntitlementsModule,
    TypeOrmModule.forFeature([
      UserEntity,
      IdentityEntity,
      SignInChallengeEntity,
      SessionEntity,
      LearningResourceEntity,
      LearningPathEntity,
      PomodoroSessionEntity,
    ]),
  ],
  controllers: [AuthController, PreferencesController],
  providers: [
    EnvironmentService,
    {
      provide: "IUserRepository",
      useFactory: (r) => new TypeOrmUserRepository(r),
      inject: [getRepositoryToken(UserEntity)],
    },
    {
      provide: "IIdentityRepository",
      useFactory: (r) => new TypeOrmIdentityRepository(r),
      inject: [getRepositoryToken(IdentityEntity)],
    },
    {
      provide: "ISignInChallengeRepository",
      useFactory: (r) => new TypeOrmSignInChallengeRepository(r),
      inject: [getRepositoryToken(SignInChallengeEntity)],
    },
    {
      provide: "ISessionRepository",
      useFactory: (r) => new TypeOrmSessionRepository(r),
      inject: [getRepositoryToken(SessionEntity)],
    },
    {
      provide: "IAccountStatsPort",
      useFactory: (resourceRepo, pathRepo, pomodoroSessionRepo) =>
        new TypeOrmAccountStatsAdapter(resourceRepo, pathRepo, pomodoroSessionRepo),
      inject: [
        getRepositoryToken(LearningResourceEntity),
        getRepositoryToken(LearningPathEntity),
        getRepositoryToken(PomodoroSessionEntity),
      ],
    },
    { provide: "ICryptoService", useClass: CryptoServiceImpl },
    {
      provide: "IJwtService",
      useFactory: (env: EnvironmentService) =>
        new JwtServiceImpl({
          secret: env.jwtSecret,
          expiresInSeconds: env.jwtExpiresInSeconds,
        }),
      inject: [EnvironmentService],
    },
    {
      provide: "IEmailService",
      useFactory: async (
        env: EnvironmentService,
      ): Promise<EmailServiceImpl | UnavailableEmailService> => {
        if (env.isDesktop) return new UnavailableEmailService();

        const templateDir = fileURLToPath(
          new URL("../emails", import.meta.url),
        );
        const tls = { rejectUnauthorized: !env.smtpSkipCertVerify };

        let smtp: SmtpConfig;

        if (env.smtpHost) {
          smtp = {
            host: env.smtpHost,
            port: env.smtpPort,
            secure: env.smtpSecure,
            auth: {
              user: env.smtpUser,
              pass: env.smtpPass,
            },
            from: env.smtpFrom,
            tls,
          };
        } else {
          if (env.isProduction) {
            throw new Error(
              "[EmailService] Missing SMTP_HOST in production. Configure SMTP_HOST, SMTP_USER and SMTP_PASS before starting the API.",
            );
          }

          const account = await nodemailer.createTestAccount();
          smtp = {
            host: "smtp.ethereal.email",
            port: 587,
            secure: false,
            auth: { user: account.user, pass: account.pass },
            from: account.user,
            tls,
          };
          console.warn(
            "[EmailService] No SMTP_HOST configured — using Ethereal dev account.",
          );
          console.warn(`  Account : ${account.user}`);
          console.warn(
            "  View sent emails at: https://ethereal.email/messages",
          );
        }

        return new EmailServiceImpl(
          templateDir,
          CAUCE_EMAIL_DECLARATIONS,
          smtp,
          CAUCE_EMAIL_GLOBALS,
        );
      },
      inject: [EnvironmentService],
    },
  ],
  exports: [
    EntitlementsModule,
    EnvironmentService,
    "IUserRepository",
    "IIdentityRepository",
    "ISignInChallengeRepository",
    "ISessionRepository",
    "ICryptoService",
    "IJwtService",
    "IEmailService",
  ],
})
export class UserModule {}
