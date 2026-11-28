---
name: Qworx Clerk OAuth
description: Mobile-safe Google OAuth behavior and Replit-managed callback configuration.
---

For Qworx mobile browsers and PWAs, social sign-in must use a same-tab redirect rather than a popup. Replit-managed Clerk instances automatically manage development and production callback URLs and JavaScript origins; use the provider setup checklist for exact custom Google OAuth credential values instead of guessing. Embedded sign-in and sign-up loading fallbacks must time out and offer a retry.

**Why:** The previous modal flow could leave mobile browsers at a blank `about:blank` page, provider callback values vary by environment, and Clerk's embedded form fallback can remain visible indefinitely when its asynchronous client initialization stalls.

**How to apply:** Keep the OAuth flow on the current page, provide a dedicated in-app callback route, distinguish that app route from the callback URI Google requires when custom credentials are used, and bound Clerk widget loading to eight seconds with a retry that remounts the widget.
