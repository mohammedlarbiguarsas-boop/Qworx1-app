---
name: Qworx cloud persistence
description: Persistence expectations for worker, workshop, task, and payroll data.
---

Worker-workshop relationships and their task, application, review, and payroll records must be tied to authenticated accounts and persisted in the cloud.

**Why:** The user selected account-based cloud persistence instead of local-only storage for these workflows.

**How to apply:** Keep cross-device business state in the authenticated API/database; local storage may cache presentation preferences but must not be the source of truth.
