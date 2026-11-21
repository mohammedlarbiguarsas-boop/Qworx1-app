---
name: Supplier wallet rules
description: User-approved supplier wallet top-up and progressive invoice fee rules.
---

Supplier wallet top-ups have a minimum of 1,000 DZD and carry no Qworx commission; after top-up confirmation, credit the full requested amount.

For a completed purchase/sale invoice, charge no commission through 4,000 DZD. Apply marginal rates to each successive 4,000 DZD band above that threshold: 0.5% on the first band, 1% on the second, 1.5% on the third, then 2% on further excess, capped at 2% and rounded to the nearest whole DZD. Deduct the fee from the supplier wallet when the invoice completes.

**Why:** The user explicitly replaced the previous charging rule: no fee at top-up; progressive commission applies only when a completed invoice exceeds 4,000 DZD.

**How to apply:** Keep the formula consistent in invoice previews, invoice completion, wallet movements, and account balance. Do not use Stripe for wallet top-ups; the confirmation method for adding money still needs to be defined before implementation.
