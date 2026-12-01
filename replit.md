# Qworx

Qworx is an Arabic-first, RTL business and community app for furniture workshops, sewing workshops, suppliers, artisans, transporters, showrooms, and customers.

## Run and verify

- `pnpm --filter @workspace/qworx run dev` — run the web app through its managed workflow.
- `pnpm --filter @workspace/api-server run dev` — build and run the API server through its managed workflow.
- `pnpm run typecheck` — typecheck shared libraries and all workspace applications.
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API validators and client hooks from OpenAPI.
- `pnpm --filter @workspace/api-server run test:security` — run storage and API security tests.
- `pnpm --filter @workspace/db run push` — apply development database schema changes when a schema change is intentionally made.

Use the managed Replit workflows for previews. The API is routed under `/api`; the web app is an artifact under `artifacts/qworx`.

## Required environment

Replit-managed environments provide these values through workspace secrets and environment configuration:

- `DATABASE_URL` — PostgreSQL connection.
- `CLERK_PUBLISHABLE_KEY` and `CLERK_SECRET_KEY` — API-side Clerk authentication.
- `VITE_CLERK_PUBLISHABLE_KEY` — browser Clerk provider.
- `PRIVATE_OBJECT_DIR` — private App Storage object directory.
- `PUBLIC_OBJECT_SEARCH_PATHS` — comma-separated public App Storage search paths.

Optional configuration:

- `QWORX_PUBLIC_URL` — published Qworx origin used by the production CORS allowlist.
- `VITE_CLERK_PROXY_URL` and `VITE_NATIVE_API_URL` — Clerk proxy and native-shell API configuration.
- `QWORX_DEV_TEST_LOGIN_ENABLED=true` — enables development test-role sign-in only when `NODE_ENV=development`; the API guard rejects it in production.

Do not copy secret values into source files or documentation.

## Project map

- `artifacts/qworx/` — React, Vite, TanStack Router web app and Android/iOS Capacitor shells.
- `artifacts/api-server/` — Express API server, Clerk middleware, routes, upload handling, and server tests.
- `lib/db/` — PostgreSQL schema and Drizzle database access.
- `lib/api-spec/openapi.yaml` — source API contract.
- `lib/api-zod/` — generated request/response validation.
- `lib/api-client-react/` — generated typed API functions and React Query hooks.
- `scripts/` — workspace maintenance scripts.

## Working conventions

- Keep UI Arabic-first and right-to-left while supporting the app's existing languages.
- Preserve authenticated ownership checks on private data and private uploaded objects.
- Change OpenAPI first, then run codegen before using generated API types.
- Do not add payment gateways, application commissions, or shipping logic unless specifically requested.
- Use the existing PostgreSQL and App Storage configuration; do not replace the persistence layer.
