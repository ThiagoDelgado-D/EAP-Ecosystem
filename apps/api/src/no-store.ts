import type { NextFunction, Request, Response } from "express";
import { API_PATH_PREFIX } from "./api-paths.js";

export const sendApiResponsesUncached = (req: Request, res: Response, next: NextFunction): void => {
  if (req.path.startsWith(API_PATH_PREFIX)) {
    res.setHeader("Cache-Control", "no-store");
  }
  next();
};
