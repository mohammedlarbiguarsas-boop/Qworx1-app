import type { QworxWorkshopModel } from "./qworx";

export type SalonShape = "normal" | "L" | "L_madouna" | "U" | "U_madouna";

export type SalonPiece = {
  id: string;
  name: string;
  lengthCm: number | null;
};

export type SalonMaterial = {
  key: string;
  label: string;
  quantity: number;
  unit: string;
  unitPrice: number | null;
  inventoryItemId: string | null;
  fixed: boolean;
  manualPrice?: boolean;
};

export type SalonInventoryItem = {
  id: string;
  name: string;
  unit: string;
};

export type SalonMaterialCost = {
  materialKey: string;
  label: string;
  unit: string;
  unitCost: string | number;
  inventoryItemId: string | null;
};

const numberValue = (value: unknown): number => {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
};

const legacyMaterials = [
  { key: "wood", label: "الحطب", field: "woodQuantity", unit: "board" },
  { key: "foam", label: "الإسفنج", field: "foamQuantity", unit: "piece" },
  { key: "fabric", label: "القماش", field: "fabricQuantity", unit: "meter" },
  { key: "glue", label: "الغراء", field: "glueQuantity", unit: "kg" },
  { key: "agrafes", label: "ليزاقاف", field: "agrafesQuantity", unit: "box" },
] as const;

function seatsInPiece(name: string): number {
  const match = /^(\d+)\s*p$/i.exec(name.trim());
  return match ? Number(match[1]) : 1;
}

export function normalizeSalonShape(model: Pick<QworxWorkshopModel, "type" | "sofaType">): SalonShape {
  const type = model.type.toLowerCase();
  const sofaType = model.sofaType.toLowerCase();
  if (["l_madouna", "corner_l_madouna", "l بمادونة"].includes(sofaType)) return "L_madouna";
  if (["u_madouna", "corner_u_madouna", "u بمادونة"].includes(sofaType)) return "U_madouna";
  if (sofaType === "l" || sofaType === "corner_l" || type === "corner_l") return "L";
  if (sofaType === "u" || sofaType === "corner_u" || type === "corner_u") return "U";
  return "normal";
}

export function suggestedPieces(shape: SalonShape, seatCount: number): string[] {
  void seatCount;
  if (shape === "L") return ["فرماجة"];
  if (shape === "L_madouna") return ["مادونة"];
  if (shape === "U") return ["فرماجة", "فرماجة"];
  if (shape === "U_madouna") return ["مادونة", "مادونة"];
  return [];
}

export function reconcileSalonCornerPieces<T extends { name: string; requiredCorner?: boolean }>(
  shape: SalonShape,
  pieces: T[],
  create: (name: string) => T,
): T[] {
  const isCorner = (piece: T) =>
    ["فرماجة", "مادونة"].includes(piece.name.trim().toLowerCase());
  const priorRequired = pieces.filter((piece) => piece.requiredCorner);
  const optionalPieces = pieces.filter((piece) => !piece.requiredCorner);
  const available = [...priorRequired, ...optionalPieces.filter(isCorner)];
  const requiredNames = suggestedPieces(shape, 0);
  const retained = new Set<T>();
  const required = requiredNames.map((name, index) => {
    const existing = available[index];
    if (!existing) return create(name);
    retained.add(existing);
    return { ...existing, name, requiredCorner: true };
  });
  const remainingOptional = pieces.filter(
    (piece) => !piece.requiredCorner && !retained.has(piece),
  );
  return [...remainingOptional, ...required];
}

type ModelComponent = NonNullable<QworxWorkshopModel["components"]>[number];

function legacySuggestedPieces(shape: SalonShape, seatCount: number): string[] {
  const seats = Math.max(1, Math.floor(seatCount) || 1);
  if ((shape === "L" || shape === "L_madouna") && seats === 7) {
    return ["3p", "3p", shape === "L" ? "فرماجة" : "مادونة"];
  }
  if ((shape === "U" || shape === "U_madouna") && seats === 7) {
    return ["3p", "3p", "3p", ...suggestedPieces(shape, seats)];
  }
  if (seats === 7) return ["1p", "1p", "2p", "3p"];
  if (seats === 6) return ["3p", "3p"];
  if (seats === 5) return ["3p", "2p"];
  if (seats === 4) return ["3p", "1p"];
  return [`${seats}p`];
}

export function normalizeSalonModel(
  model: QworxWorkshopModel,
  inventory: SalonInventoryItem[] = [],
  costs: SalonMaterialCost[] = [],
): { shape: SalonShape; seatCount: number; pieces: SalonPiece[]; materials: SalonMaterial[] } {
  const shape = normalizeSalonShape(model);
  const typeSeatCount =
    model.type === "seven_seats" || model.sofaType === "7-seat" ? 7 :
    model.type === "six_seats" || model.sofaType === "6-seat" ? 6 : 0;
  const seatCount = Math.max(1, Math.floor(numberValue(model.seatCount) || typeSeatCount || 7));
  const storedComponents = model.components ?? [];
  const standardLength = numberValue(model.standardLengthCm);

  let pieces: SalonPiece[];
  if (storedComponents.length) {
    pieces = storedComponents.map((component, index) => ({
      id: component.id || `legacy-piece-${index}`,
      name: component.name || "قطعة",
      lengthCm:
        numberValue(component.length) *
          (component.lengthUnit === "meter" ? 100 : 1) || null,
    }));
    if (pieces.length === 1 && pieces[0]?.lengthCm == null && standardLength > 0) {
      pieces[0]!.lengthCm = standardLength;
    }
    if (pieces.every((piece) => piece.lengthCm == null) && standardLength > 0) {
      const weights = storedComponents.map((component) => seatsInPiece(component.name));
      const totalWeight = weights.reduce((sum, weight) => sum + weight, 0) || pieces.length;
      pieces = pieces.map((piece, index) => ({
        ...piece,
        lengthCm: (standardLength * (weights[index] || 1)) / totalWeight,
      }));
    }
  } else {
    const names = legacySuggestedPieces(shape, seatCount);
    const weights = names.map(seatsInPiece);
    const totalWeight = weights.reduce((sum, weight) => sum + weight, 0) || names.length;
    pieces = names.map((name, index) => ({
      id: `migrated-piece-${index}-${name}`,
      name,
      lengthCm: standardLength > 0 ? (standardLength * (weights[index] || 1)) / totalWeight : null,
    }));
  }

  const materialMap = new Map<string, SalonMaterial>();
  const addMaterial = (material: SalonMaterial) => {
    const groupKey = `${material.key}|${material.unit}|${material.fixed ? "fixed" : "scaled"}`;
    const existing = materialMap.get(groupKey);
    if (existing) {
      existing.quantity += material.quantity;
      if (existing.unitPrice == null && material.unitPrice != null) {
        existing.unitPrice = material.unitPrice;
      }
    } else {
      materialMap.set(groupKey, { ...material, key: groupKey });
    }
  };
  const findCost = (key: string, inventoryItemId: string | null) =>
    costs.find((cost) => inventoryItemId && cost.inventoryItemId === inventoryItemId) ??
    costs.find((cost) => cost.materialKey === key);

  const componentUses = storedComponents.flatMap((component: ModelComponent) =>
    (component.materialUse ?? []).map((use) => ({ component, use })),
  );

  if (componentUses.length) {
    for (const { component, use } of componentUses) {
      const linkedId =
        use.inventoryItemId ??
        (use.materialKey.startsWith("inventory_") ? use.materialKey.slice("inventory_".length) : null);
      const linkedItem = inventory.find((item) => item.id === linkedId);
      const cost = findCost(use.materialKey, linkedId);
      const savedPrice = use.unitCost;
      const unitPrice =
        savedPrice != null && Number.isFinite(Number(savedPrice))
          ? numberValue(savedPrice)
          : cost
            ? numberValue(cost.unitCost)
            : null;
      addMaterial({
        key: use.materialKey,
        label: use.label || cost?.label || linkedItem?.name || use.materialKey,
        quantity: numberValue(use.quantity) * Math.max(1, numberValue(component.defaultQuantity)),
        unit: use.unit,
        unitPrice,
        inventoryItemId: linkedId,
        fixed: use.scaleWithLength === false,
        manualPrice: savedPrice != null,
      });
    }
    const representedInventoryIds = new Set(
      [...materialMap.values()]
        .map((material) => material.inventoryItemId)
        .filter((id): id is string => Boolean(id)),
    );
    for (const modelItem of model.materialItems ?? []) {
      if (representedInventoryIds.has(modelItem.materialId)) continue;
      const linkedItem = inventory.find((item) => item.id === modelItem.materialId);
      if (!linkedItem) continue;
      const key = `inventory_${linkedItem.id}`;
      const cost = findCost(key, linkedItem.id);
      addMaterial({
        key,
        label: linkedItem.name,
        quantity: numberValue(modelItem.quantity),
        unit: linkedItem.unit,
        unitPrice: cost ? numberValue(cost.unitCost) : null,
        inventoryItemId: linkedItem.id,
        fixed: false,
      });
    }
  } else if (model.materialItems?.length) {
    for (const modelItem of model.materialItems) {
      const linkedItem = inventory.find((item) => item.id === modelItem.materialId);
      if (!linkedItem) continue;
      const key = `inventory_${linkedItem.id}`;
      const cost = findCost(key, linkedItem.id);
      addMaterial({
        key,
        label: linkedItem.name,
        quantity: numberValue(modelItem.quantity),
        unit: linkedItem.unit,
        unitPrice: cost ? numberValue(cost.unitCost) : null,
        inventoryItemId: linkedItem.id,
        fixed: false,
      });
    }
  } else {
    for (const legacy of legacyMaterials) {
      const quantity = numberValue(model[legacy.field]);
      if (!quantity) continue;
      const cost = findCost(legacy.key, null);
      const linkedItem = cost?.inventoryItemId
        ? inventory.find((item) => item.id === cost.inventoryItemId)
        : undefined;
      addMaterial({
        key: cost?.materialKey ?? legacy.key,
        label: cost?.label || linkedItem?.name || legacy.label,
        quantity,
        unit: cost?.unit ?? legacy.unit,
        unitPrice: cost ? numberValue(cost.unitCost) : null,
        inventoryItemId: cost?.inventoryItemId ?? null,
        fixed: false,
      });
    }
  }

  return { shape, seatCount, pieces, materials: [...materialMap.values()] };
}

export function calculateSalonScale(
  pieces: SalonPiece[],
  nextLengths: Record<string, string | number | null | undefined>,
) {
  const originalLength = pieces.reduce((sum, piece) => sum + numberValue(piece.lengthCm), 0);
  const hasNewLengths = Object.values(nextLengths).some(
    (length) => length != null && String(length).trim() !== "",
  );
  const resolvedLengths = pieces.map((piece) => {
    const raw = nextLengths[piece.id];
    const isBlank = raw == null || String(raw).trim() === "";
    return {
      original: numberValue(piece.lengthCm),
      next: isBlank ? numberValue(piece.lengthCm) : numberValue(raw),
    };
  });
  const newLength = resolvedLengths.reduce((sum, piece) => sum + piece.next, 0);
  const valid =
    pieces.length > 0 &&
    hasNewLengths &&
    originalLength > 0 &&
    newLength > 0 &&
    resolvedLengths.every((piece) => piece.original > 0 && piece.next > 0);
  const ratio = valid ? newLength / originalLength : 0;
  return {
    originalLength,
    newLength,
    hasNewLengths,
    ratio,
    percentChange: valid ? (ratio - 1) * 100 : 0,
    valid,
  };
}

export function scaleSalonMaterials(materials: SalonMaterial[], ratio: number) {
  return materials.map((material) => {
    const nextQuantity = material.fixed ? material.quantity : material.quantity * ratio;
    return {
      ...material,
      nextQuantity,
      costChange:
        material.unitPrice == null ? null : (nextQuantity - material.quantity) * material.unitPrice,
    };
  });
}

export function calculateSalonCost(materials: SalonMaterial[], laborCost: number, ratio = 1) {
  const scaled = scaleSalonMaterials(materials, ratio);
  const materialCostBefore = scaled.reduce(
    (sum, material) => sum + (material.unitPrice == null ? 0 : material.quantity * material.unitPrice),
    0,
  );
  const materialCostAfter = scaled.reduce(
    (sum, material) =>
      sum + (material.unitPrice == null ? 0 : material.nextQuantity * material.unitPrice),
    0,
  );
  return {
    materials: scaled,
    laborBefore: numberValue(laborCost),
    laborAfter: numberValue(laborCost) * Math.max(0, ratio),
    materialCostBefore,
    materialCostAfter,
    totalBefore: materialCostBefore + numberValue(laborCost),
    totalAfter: materialCostAfter + numberValue(laborCost) * Math.max(0, ratio),
    complete: materials.every((material) => material.unitPrice != null),
  };
}
