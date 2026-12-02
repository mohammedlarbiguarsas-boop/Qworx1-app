import type { Request, RequestHandler, Response } from "express";

export function isDevTestLoginEnabled(
  environment: NodeJS.ProcessEnv = process.env,
): boolean {
  return (
    environment.NODE_ENV === "development" &&
    environment.QWORX_DEV_TEST_LOGIN_ENABLED === "true"
  );
}

export function getDevTestLoginStatus(_req: Request, res: Response): void {
  res.set("Cache-Control", "no-store");
  res.json({ enabled: isDevTestLoginEnabled() });
}

export const requireDevTestLoginEnabled: RequestHandler = (_req, res, next) => {
  if (!isDevTestLoginEnabled()) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  next();
};

export function warnIfDevTestLoginMisconfigured(
  environment: NodeJS.ProcessEnv = process.env,
  logError: (message: string) => void = console.error,
): void {
  if (
    environment.NODE_ENV === "production" &&
    environment.QWORX_DEV_TEST_LOGIN_ENABLED !== undefined
  ) {
    logError(
      "QWORX_DEV_TEST_LOGIN_ENABLED is ignored in production; development test login remains disabled.",
    );
  }
}
