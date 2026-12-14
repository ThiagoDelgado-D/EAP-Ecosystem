import type { NextFunction, Request, Response } from "express";
import { ForbiddenError, toErrorBody } from "domain-lib";

export const DESKTOP_HOST = "127.0.0.1";

export const rejectForeignHost = (req: Request, res: Response, next: NextFunction): void => {
  if (req.headers.host === `${DESKTOP_HOST}:${req.socket.localPort}`) {
    next();
    return;
  }

  const error = new ForbiddenError();
  res.status(error.statusCode).json(toErrorBody(error));
};
