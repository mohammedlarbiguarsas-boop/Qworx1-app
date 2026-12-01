export function isRequestOriginAllowed(
  origin: string | undefined,
  allowedOrigins: ReadonlySet<string>,
  isDevelopment: boolean,
): boolean {
  return isDevelopment || origin === undefined || allowedOrigins.has(origin);
}
