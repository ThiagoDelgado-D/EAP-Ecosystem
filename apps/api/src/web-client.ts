import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { NestExpressApplication } from "@nestjs/platform-express";
import type { NextFunction, Request, Response } from "express";
import { API_PATH_PREFIX } from "./api-paths.js";

export const DEPLOYMENT_DESCRIPTOR_NAME = "cauce-deployment";

const HEAD_END = "</head>";

export class IndexWithoutHeadError extends Error {
  constructor() {
    super("The web client's index.html has no </head> to write the deployment into");
    this.name = "IndexWithoutHeadError";
  }
}

const isPageNavigation = (req: Request): boolean =>
  req.method === "GET" &&
  !req.path.startsWith(API_PATH_PREFIX) &&
  (req.headers.accept ?? "").includes("text/html");

export const withDeploymentDescriptor = (indexHtml: string, deployment: string): string => {
  if (!indexHtml.includes(HEAD_END)) throw new IndexWithoutHeadError();
  return indexHtml.replace(
    HEAD_END,
    `<meta name="${DEPLOYMENT_DESCRIPTOR_NAME}" content="${deployment}">\n${HEAD_END}`,
  );
};

export const serveWebClient = (
  app: NestExpressApplication,
  webDist: string,
  deployment: string,
): void => {
  const page = withDeploymentDescriptor(readFileSync(join(webDist, "index.html"), "utf8"), deployment);

  app.useStaticAssets(webDist, { index: false });
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (!isPageNavigation(req)) {
      next();
      return;
    }
    res.type("html").send(page);
  });
};
