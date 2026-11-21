---
name: Qworx cloud persistence
description: Persistence expectations for worker, workshop, task, and payroll data.
---

Worker-workshop relationships and their task, application, review, and payroll records must be tied to authenticated accounts and persisted in the cloud.

**Why:** The user selected account-based cloud persistence instead of local-only storage for these workflows.

**How to apply:** Keep cross-device business state in the authenticated API/database; local storage may cache presentation preferences but must not be the source of truth.

Post authorship belongs to the original publishing identity and profession, not whichever profession is currently selected. Artisan posts must remain in the shared home feed and artisan's profile, never in a workshop-owner profile after switching professions.

**Why:** The user reported posts being reassigned visually when switching roles, and explicitly requires the original author's identity to remain fixed.

**How to apply:** Treat role switching as a display/account workflow, not as transfer of existing content. Filter personal timelines by original author and publishing profession; do not relabel posts using the viewer's profile.

Daily workshop reservations are calendar-day records, calculated by the server in the Africa/Algiers timezone and assigned atomically when an available task is reserved.

**Why:** A reservation is for a local work day, not a moment in time; server-side dates prevent client timezone differences and simultaneous claims from producing inconsistent bookings.

**How to apply:** Store booking dates as PostgreSQL `DATE` values in `YYYY-MM-DD` form, derive them on the server, and retain the date when the work is completed.

Linked supplier invoices are completed atomically across both stock ledgers, the paired debt books, and cash movements. Cancellation keeps an auditable cancelled invoice, reverses stock with a return movement, offsets any paid amount with opposite cash entries, and removes the paired debts.

**Why:** Deleting the original financial rows would erase audit history, while silently cancelling after workshop materials have already been consumed could create negative stock or an inaccurate balance.

**How to apply:** Keep invoice cancellation transactional and idempotent. Refuse it when the workshop no longer has enough of the supplied material to reverse; clean only the reserved demo workshop and its dependent records in development.
