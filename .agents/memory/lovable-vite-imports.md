---
name: Lovable Vite imports
description: Replit startup behavior for projects exported from Lovable's TanStack Vite setup
---

When restoring a Lovable TanStack Start project into a Replit web artifact, keep its preset and app code intact but explicitly bind Vite to `0.0.0.0`, the workflow-provided `PORT`, and `allowedHosts: true` in the forwarded `vite.server` options.

**Why:** The Lovable preset defaults to IPv6 `::` on port 8080 when it does not detect its own sandbox environment, which prevents the Replit preview workflow from starting.

**How to apply:** Only add the launch binding/host allowlist override and the artifact package name required by the managed workflow; do not redesign or convert the TanStack Start source.