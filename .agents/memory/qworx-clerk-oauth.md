---
name: Qworx Clerk OAuth
description: Mobile-safe Google OAuth behavior and Replit-managed callback configuration.
---

For Qworx mobile browsers and PWAs, social sign-in must use a same-tab redirect rather than a popup. Replit-managed Clerk instances automatically manage development and production callback URLs and JavaScript origins; use the provider setup checklist for exact custom Google OAuth credential values instead of guessing.

**Why:** The previous modal flow could leave mobile browsers at a blank `about:blank` page, and provider callback values vary by environment.

**How to apply:** Keep the OAuth flow on the current page, provide a dedicated in-app callback route, and distinguish that app route from the callback URI Google requires when custom credentials are used.
