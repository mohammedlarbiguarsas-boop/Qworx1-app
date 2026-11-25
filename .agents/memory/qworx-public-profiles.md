---
name: Qworx public profiles
description: Privacy boundary between owner-only profile tools and visitor-facing Qworx profiles.
---

Public profile pages should use an allowlisted server projection for profile details and relationships. Show curated catalog content and safe partner names, but never expose saved-account lists, owner tools, memberships' role grants, workshop QR/public codes, or private galleries. The owner profile route remains distinct and can use owner-scoped state.

**Why:** Hiding a tab only changes the interface; visitors can still inspect API responses. QR codes and saved lists are operational/private even when ordinary business relationships are public.

**How to apply:** For new profile fields, explicitly decide whether they belong in the public response, render public catalog metadata separately from operational records, and redact internal identifiers from relationship projections.
