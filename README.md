# Qworx

Qworx is an Arabic-first, right-to-left app connecting furniture and sewing workshops, suppliers, artisans, transporters, showrooms, and customers. It combines professional community features with workshop operations such as orders, inventory, workshop models, supplier records, transport trips, messaging, and profiles.

## Run commands

Use the Replit-managed workflows for local previews:

- Web app: `pnpm --filter @workspace/qworx run dev`
- API server: `pnpm --filter @workspace/api-server run dev`
- Full workspace typecheck: `pnpm run typecheck`
- API security tests: `pnpm --filter @workspace/api-server run test:security`
- API contract code generation: `pnpm --filter @workspace/api-spec run codegen`

The web artifact is in `artifacts/qworx/`. The Express API serves endpoints under `/api`.

## Environment variables

Required in the corresponding Replit environments:

- `DATABASE_URL` — PostgreSQL connection string.
- `CLERK_PUBLISHABLE_KEY` and `CLERK_SECRET_KEY` — server-side Clerk configuration.
- `VITE_CLERK_PUBLISHABLE_KEY` — client-side Clerk configuration.
- `PRIVATE_OBJECT_DIR` — private App Storage directory for user uploads.
- `PUBLIC_OBJECT_SEARCH_PATHS` — comma-separated App Storage paths for public assets.

Optional:

- `QWORX_PUBLIC_URL` — public web origin allowed by production CORS.
- `VITE_CLERK_PROXY_URL` — Clerk proxy configuration for the web client.
- `VITE_NATIVE_API_URL` — API origin used by the native shell.
- `QWORX_DEV_TEST_LOGIN_ENABLED=true` — enables role test accounts only in development; `NODE_ENV=production` always disables the API route.

Never put secret values in this file.

## Folder map

```text
artifacts/
  api-server/       Express API, routes, storage access, tests
  qworx/            React/Vite app and Capacitor Android/iOS projects
lib/
  api-spec/         OpenAPI source of truth
  api-zod/          Generated validation schemas
  api-client-react/ Generated API client and React Query hooks
  db/               PostgreSQL schema and Drizzle access
scripts/            Workspace utility scripts
```

The OpenAPI document lives at `lib/api-spec/openapi.yaml`. Regenerate client and validation code after changing it.
