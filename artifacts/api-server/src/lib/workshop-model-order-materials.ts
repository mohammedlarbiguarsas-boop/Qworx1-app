export type WorkshopOrderInventoryItem = {
  id: string;
  name: string;
  category: string;
  unit: string;
};

export type WorkshopOrderModelItem = {
  materialId: string;
  quantity: string | number;
};

export type WorkshopOrderMaterialCost = {
  materialKey: string;
  label: string;
  unit: string;
  unitCost: string | number;
  inventoryItemId: string | null;
};

export type WorkshopOrderModel = {
  woodQuantity?: string | number | null;
  fabricQuantity?: string | number | null;
  foamQuantity?: string | number | null;
  glueQuantity?: string | number | null;
  agrafesQuantity?: string | number | null;
  components?: Array<{
    defaultQuantity?: number | null;
    materialUse?: Array<{
      materialKey: string;
      inventoryItemId?: string | null;
      quantity: number;
    }>;
  }> | null;
};

export type DerivedWorkshopOrderMaterial = {
  inventoryItemId: string;
  itemName: string;
  category: string;
  unit: string;
  quantity: number;
};

const positiveNumber = (value: unknown): number => {
  const number = Number(value ?? 0);
  return Number.isFinite(number) && number > 0 ? number : 0;
};

const legacyMaterialFields = [
  { key: "wood", field: "woodQuantity" },
  { key: "fabric", field: "fabricQuantity" },
  { key: "foam", field: "foamQuantity" },
  { key: "glue", field: "glueQuantity" },
  { key: "agrafes", field: "agrafesQuantity" },
] as const;

export function deriveWorkshopOrderMaterials(input: {
  model: WorkshopOrderModel;
  modelItems: WorkshopOrderModelItem[];
  inventory: WorkshopOrderInventoryItem[];
  costs: WorkshopOrderMaterialCost[];
  quantity: number;
}): DerivedWorkshopOrderMaterial[] {
  const inventoryById = new Map(input.inventory.map((item) => [item.id, item]));
  const totals = new Map<string, number>();
  const costByKey = new Map(input.costs.map((cost) => [cost.materialKey, cost]));
  const linkedInventoryId = (use: {
    materialKey: string;
    inventoryItemId?: string | null;
  }) =>
    use.inventoryItemId ??
    (use.materialKey.startsWith("inventory_")
      ? use.materialKey.slice("inventory_".length)
      : costByKey.get(use.materialKey)?.inventoryItemId ?? null);
  const add = (inventoryItemId: string | null | undefined, amount: number) => {
    if (!inventoryItemId || !inventoryById.has(inventoryItemId) || amount <= 0) return;
    totals.set(inventoryItemId, (totals.get(inventoryItemId) ?? 0) + amount);
  };
  const components = input.model.components ?? [];
  const componentUses = components.flatMap((component) =>
    (component.materialUse ?? []).map((use) => ({ component, use })),
  );

  if (componentUses.length) {
    for (const { component, use } of componentUses) {
      const linkedId = linkedInventoryId(use);
      add(
        linkedId,
        positiveNumber(use.quantity) *
          Math.max(1, positiveNumber(component.defaultQuantity)) *
          input.quantity,
      );
    }
    const representedIds = new Set(
      componentUses.flatMap(({ use }) => {
        const id = linkedInventoryId(use);
        return id && inventoryById.has(id) ? [id] : [];
      }),
    );
    for (const item of input.modelItems) {
      if (!representedIds.has(item.materialId)) {
        add(item.materialId, positiveNumber(item.quantity) * input.quantity);
      }
    }
  } else if (input.modelItems.length) {
    for (const item of input.modelItems) {
      add(item.materialId, positiveNumber(item.quantity) * input.quantity);
    }
  } else {
    for (const legacy of legacyMaterialFields) {
      const quantity = positiveNumber(input.model[legacy.field]);
      if (!quantity) continue;
      const cost = input.costs.find((item) => item.materialKey === legacy.key);
      add(cost?.inventoryItemId, quantity * input.quantity);
    }
  }

  return [...totals.entries()].map(([inventoryItemId, quantity]) => {
    const item = inventoryById.get(inventoryItemId)!;
    return {
      inventoryItemId,
      itemName: item.name,
      category: item.category,
      unit: item.unit,
      quantity,
    };
  });
}
