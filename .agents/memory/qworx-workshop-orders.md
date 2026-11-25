---
name: Qworx workshop customer orders
description: Separation and access rules for workshop orders collected from customers and social platforms.
---

Keep customer-originated workshop orders separate from QR market-work items. Customer orders carry their source, specialty, delivery expectation, assignment mode, and execution status; open claims must be atomic, and direct assignment or claims are limited to current workshop members.

Keep the QR-based workshop market as a standalone destination rather than nesting its active navigation under the artisan professional-space route; determine access from the signed-in account and workshop membership, not a stale local profession selection.

**Why:** A workshop order is a team production record with sourcing and distribution context, while a market task is an individual opportunity with its own booking and payroll behavior.

**How to apply:** Add future customer-order workflows to the workshop-order records and keep the existing artisan-market tasks unchanged unless the user explicitly asks to unify them. Preserve old links only as redirects to the standalone market.

Production material quantities are totals for the entire order, not quantities per finished piece. Consume them at the transition to execution, not when an artisan reserves the work. Completion records the actual produced quantity, which may differ from the requested quantity.

**Why:** The user allowed consumption at reservation or execution; execution avoids removing stock for work that has only been booked. Explicit total requirements avoid accidentally multiplying material use by the number of pieces.

**How to apply:** Label this timing and quantity scope clearly in forms. Keep status changes, inventory effects, and progress records in one transaction, and reject repeated transitions rather than recording another stock movement.

Public customer tracking links are unguessable bearer tokens and must expose only the order model, dimensions, payment summary, and status history. Worker-facing order data must be allowlisted at every API response boundary, including mutation and error responses; customer contact/payment details and live inventory balances remain owner-only.

**Why:** Hiding fields in the interface is not authorization; action responses and shared tracking URLs can bypass the normal role-based screen.

**How to apply:** Return explicit public/worker projections instead of raw order rows, avoid shared caching for token pages, and keep tracking URLs out of worker state.

Sewing-workshop workflows stay separate from upholstery inventory: use a sewing model/size catalog, linked workshop records, stage assignments, receipt confirmations, and weekly completion entries, but do not add or deduct inventory for the sewing workshop.

**Why:** Sewing workshops are service partners in this workflow; the user explicitly deferred inventory for this profession, while linked upholstery workshops retain their own stock records.

**How to apply:** Keep sewing stage transitions and schedules in sewing-specific records. Only send sewing work to a linked upholstery workshop through its existing workshop relationship; never create sewing stock movements. External requests require sewing-owner approval, and the cutting stage reaches eligible workers only after fabric is confirmed received (or no fabric is required). Notify each participant only for events they need to act on or know about.
