import { join } from "node:path";
import type { NestExpressApplication } from "@nestjs/platform-express";
import type { NextFunction, Request, Response } from "express";
import { API_PATH_PREFIX } from "./api-paths.js";

const isPageNavigation = (req: Request): boolean =>
  req.method === "GET" &&
  !req.path.startsWith(API_PATH_PREFIX) &&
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
