---
name: Qworx reference models
description: Persistence and cost calculation rules for workshop sofa models.
---

Reference models store their type, optional name, labor cost, and per-inventory-material quantities. Their material cost is derived from the inventory's current purchase prices; do not snapshot or persist a computed total on the model.

**Why:** The workshop needs model estimates to follow the current inventory price records, and material quantities are the reusable reference rather than a permanent price quote.

**How to apply:** When extending the model wizard or calculator, keep material quantities linked to inventory records and recompute totals at read/calculation time. Preserve legacy model columns and consumption data so saved models remain usable.

Workshop model rows remain the stable type records because orders, inventory requirements, and per-model stage prices reference their IDs. Salon names belong to a parent salon row; legacy models without a parent are presented as one-type salons and are linked without changing their model ID when another type is added.

**Why:** Replacing or re-keying legacy model rows would break saved order links, stock reservations, or stage-price overrides.

**How to apply:** Keep each type's existing model ID stable. Treat an ungrouped legacy row as a virtual salon until a user adds a sibling type, then create the parent using the legacy row's ID and attach that row.
