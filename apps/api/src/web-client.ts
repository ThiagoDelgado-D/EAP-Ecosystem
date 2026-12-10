import { join } from "node:path";
import type { NestExpressApplication } from "@nestjs/platform-express";
import type { NextFunction, Request, Response } from "express";

const isPageNavigation = (req: Request): boolean =>
  req.method === "GET" &&
  !req.path.startsWith("/api/") &&
  (req.headers.accept ?? "").includes("text/html");

export const serveWebClient = (
  app: NestExpressApplication,
  webDist: string,
): void => {
  const indexHtml = join(webDist, "index.html");

  app.useStaticAssets(webDist);
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (!isPageNavigation(req)) {
      next();
      return;
    }
    res.sendFile(indexHtml);
  });
};
