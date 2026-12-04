export type NormalizedWorkshopOrderMaterial = {
  inventoryItemId: string;
  itemName: string;
  category: string;
  unit: string;
  quantity: number;
};

export function normalizeWorkshopOrderMaterials(value: unknown): {
  invalid: boolean;
  materials: NormalizedWorkshopOrderMaterial[];
} {
  if (value === undefined) return { invalid: false, materials: [] };
  if (!Array.isArray(value) || value.length > 100) {
    return { invalid: true, materials: [] };
  }

  const materials: NormalizedWorkshopOrderMaterial[] = [];
  for (const input of value) {
    const row =
      typeof input === "object" && input !== null
        ? (input as Record<string, unknown>)
        : {};
    const inventoryItemId =
      typeof row.inventoryItemId === "string" ? row.inventoryItemId.trim() : "";
    const itemName = typeof row.itemName === "string" ? row.itemName.trim().slice(0, 100) : "";
    const category =
      typeof row.category === "string" ? row.category.trim().slice(0, 80) || "مواد أخرى" : "مواد أخرى";
    const unit = typeof row.unit === "string" ? row.unit.trim().slice(0, 30) || "piece" : "piece";
    const hasAnyValue = Boolean(inventoryItemId || itemName);
    if (!hasAnyValue) continue;

    const quantity = Number(row.quantity);
    if (
      (!inventoryItemId && !itemName) ||
      !Number.isFinite(quantity) ||
      quantity <= 0 ||
      quantity > 1_000_000
    ) {
      return { invalid: true, materials: [] };
    }
    materials.push({ inventoryItemId, itemName, category, unit, quantity });
  }

  const linkedIds = materials.flatMap((material) =>
    material.inventoryItemId ? [material.inventoryItemId] : [],
  );
  if (new Set(linkedIds).size !== linkedIds.length) {
    return { invalid: true, materials: [] };
  }
  return { invalid: false, materials };
}
