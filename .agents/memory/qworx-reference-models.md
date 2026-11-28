---
name: Qworx reference models
description: Persistence and cost calculation rules for workshop sofa models.
---

Reference models store their type, optional name, labor cost, and per-inventory-material quantities. Their material cost is derived from the inventory's current purchase prices; do not snapshot or persist a computed total on the model.

**Why:** The workshop needs model estimates to follow the current inventory price records, and material quantities are the reusable reference rather than a permanent price quote.

**How to apply:** When extending the model wizard or calculator, keep material quantities linked to inventory records and recompute totals at read/calculation time. Preserve legacy model columns and consumption data so saved models remain usable.
