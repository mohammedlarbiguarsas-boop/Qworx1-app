---
name: Supplier wallet scope
description: User-approved future supplier wallet rules and the current decision to defer wallet functionality.
---

Current supplier-management scope excludes wallet balances, top-ups, payment rails, and commission behavior or UI until the user explicitly reopens that phase.

Supplier wallet top-ups have a minimum of 1,000 DZD and carry no Qworx commission; after top-up confirmation, credit the full requested amount.

For a completed purchase/sale invoice, charge no commission through 4,000 DZD. Apply marginal rates to each successive 4,000 DZD band above that threshold: 0.5% on the first band, 1% on the second, 1.5% on the third, then 2% on further excess, capped at 2% and rounded to the nearest whole DZD. Deduct the fee from the supplier wallet when the invoice completes.

**Why:** The user postponed wallet functionality while prioritizing the supplier's core store operations. The approved formula remains useful for a future phase but must not leak into current flows.

**How to apply:** Do not build wallet, top-up, Stripe, or commission behavior unless the user explicitly resumes that phase. If resumed, apply the formula above and confirm any still-open payment-handling decisions first.
