export function isDevTestLoginEnabled(
  environment: NodeJS.ProcessEnv = process.env,
): boolean {
  return (
    environment.NODE_ENV === "development" &&
    environment.QWORX_DEV_TEST_LOGIN_ENABLED === "true"
  );
}
