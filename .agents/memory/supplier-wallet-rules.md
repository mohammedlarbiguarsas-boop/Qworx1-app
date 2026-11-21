---
name: Supplier wallet rules
description: User-approved top-up minimum and fee policy, plus Stripe readiness constraint.
---

Supplier wallet top-ups have a minimum of 1,000 DZD. Apply no Qworx fee through 4,000 DZD; above that threshold, charge 2% only on the excess amount. The fee is added to the payment, while the requested top-up amount is credited to the wallet (for example, a 10,000 DZD top-up costs 10,120 DZD and credits 10,000 DZD).

**Why:** The user explicitly chose this fee schedule and chose to add the fee on top of the requested wallet credit.

**How to apply:** Keep this rule consistent in the checkout preview, confirmed-payment ledger, and wallet balance. Before enabling live DZD payments, verify that the connected Stripe account's country is eligible; do not silently switch to another currency if it is not.
