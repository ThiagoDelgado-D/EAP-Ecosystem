import { Module } from "@nestjs/common";
import { HealthModule } from "./health/health.module.js";
import { LearningResourceModule } from "./learning-resource/learning-resource.module.js";
import { LearningPathModule } from "./learning-path/learning-path.module.js";
import { PomodoroModule } from "./pomodoro/pomodoro.module.js";
import { RecommendationModule } from "./recommendation/recommendation.module.js";
import { DatabaseModule } from "./database/database.module.js";
import { ConfigModule } from "@nestjs/config";
import { LoggingInterceptor } from "./interceptors/logging.interceptor.js";
import { APP_INTERCEPTOR } from "@nestjs/core";
import { UserModule } from "./user/user.module.js";
import { signInModules } from "./user/sign-in.module.js";
import { AppConfigModule } from "./config/app-config.module.js";
import { RateLimitModule } from "./rate-limit/rate-limit.module.js";
import { isDesktopDeployment } from "./shell-secrets.js";
import { backupModules } from "./backups/backups.module.js";

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ".env",
      ignoreEnvFile: isDesktopDeployment(),
    }),
    AppConfigModule,
    RateLimitModule,
    DatabaseModule,
    HealthModule,
    LearningResourceModule,
    LearningPathModule,
    PomodoroModule,
    RecommendationModule,
    UserModule,
    ...signInModules(isDesktopDeployment()),
    ...backupModules(isDesktopDeployment()),
  ],
  controllers: [],
  providers: [
    {
      provide: APP_INTERCEPTOR,
      useClass: LoggingInterceptor,
    },
  ],
})
export class AppModule {}
