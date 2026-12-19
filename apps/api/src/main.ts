import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module.js";
import { configureRequestHandling } from "./app-setup.js";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { serveWebClient } from "./web-client.js";
import {
  connectToShell,
  reportStartupFailure,
  requestBackupPlaces,
  requestSecrets,
} from "./desktop-shell.js";
import {
  DESKTOP_DEPLOYMENT,
  isDesktopDeployment,
  SERVER_DEPLOYMENT,
  useShellSecrets,
} from "./shell-secrets.js";
import { rejectForeignHost } from "./desktop-host.js";
import { sendApiResponsesUncached } from "./no-store.js";
import { sendContentSecurityPolicy } from "./content-security-policy.js";
import { useBackupPlaces } from "./backups/backup-places.js";

async function bootstrap() {
  const isDesktop = isDesktopDeployment();
  useShellSecrets(await requestSecrets());
  useBackupPlaces(await requestBackupPlaces());
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    abortOnError: false,
    bodyParser: !isDesktop,
  });
  app.enableShutdownHooks();
  if (isDesktop) {
    app.use(rejectForeignHost);
    app.use(sendApiResponsesUncached);
    app.use(sendContentSecurityPolicy);
    app.useBodyParser("json");
  }
  if (!isDesktop) {
    app.set("trust proxy", 1);
  }
  configureRequestHandling(app);
  if (process.env.WEB_DIST) {
    serveWebClient(app, process.env.WEB_DIST, isDesktop ? DESKTOP_DEPLOYMENT : SERVER_DEPLOYMENT);
  }
  if (!isDesktop) {
    app.enableCors({
      origin: process.env.CORS_ORIGIN ?? "http://localhost:4200",
      credentials: true,
    });
  }
  const port = process.env.PORT ?? 3000;
  if (process.env.HOST) {
    await app.listen(port, process.env.HOST);
  } else {
    await app.listen(port);
  }
  connectToShell(app);
}
try {
  await bootstrap();
} catch (error: unknown) {
  console.error(error);
  reportStartupFailure(error);
}
