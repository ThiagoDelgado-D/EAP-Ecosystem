import type { NextFunction, Request, Response } from "express";

export const DESKTOP_CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: https:",
  "font-src 'self'",
  "connect-src 'self'",
  "media-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

export const sendContentSecurityPolicy = (_req: Request, res: Response, next: NextFunction): void => {
  res.setHeader("Content-Security-Policy", DESKTOP_CONTENT_SECURITY_POLICY);
  next();
};
