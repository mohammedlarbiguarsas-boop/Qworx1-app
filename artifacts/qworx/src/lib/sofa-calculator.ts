import type { QworxWorkshopMaterialCost, QworxWorkshopModel } from "./qworx";

export const sofaMaterials = [
  { key: "wood", field: "woodQuantity", label: "الحطب", defaultUnit: "board" },
  { key: "fabric", field: "fabricQuantity", label: "القماش", defaultUnit: "meter" },
  { key: "foam", field: "foamQuantity", label: "الإسفنج", defaultUnit: "piece" },
  { key: "glue", field: "glueQuantity", label: "الغراء", defaultUnit: "kg" },
  { key: "agrafes", field: "agrafesQuantity", label: "ليزاڤغاف (Agrafes)", defaultUnit: "box" },
] as const;

export type SofaMaterialKey = (typeof sofaMaterials)[number]["key"];
export type SofaDimensions = { lengthCm: number; widthCm: number; seatCount: number };
export type SelectedWorkshopPart = {
  id: string;
  componentId: string;
  quantity: number;
  length: number | null;
  lengthUnit: "cm" | "meter";
};

const num = (value: string | number | null | undefined) => Number(value ?? 0) || 0;
export const roundSofaMoney = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;

const distanceUnits = new Set(["centimeter", "cm", "meter", "m"]);

export function convertMaterialQuantity(
  quantity: number,
  fromUnit: string,
  toUnit: string,
): number | null {
  if (fromUnit === toUnit) return quantity;
  if (!distanceUnits.has(fromUnit) || !distanceUnits.has(toUnit)) return null;
  const meters = fromUnit === "centimeter" || fromUnit === "cm" ? quantity / 100 : quantity;
  return toUnit === "centimeter" || toUnit === "cm" ? meters * 100 : meters;
}

export function convertUnitPrice(price: number, fromUnit: string, toUnit: string): number | null {
  if (fromUnit === toUnit) return price;
  const converted = convertMaterialQuantity(1, fromUnit, toUnit);
  return converted === null || converted === 0 ? null : price / converted;
}

export function calculateComponentConsumption(
  model: QworxWorkshopModel,
  selectedParts: SelectedWorkshopPart[],
  materialCosts: QworxWorkshopMaterialCost[],
) {
  const components = model.components ?? [];
  const materials = new Map<string, { quantity: number; unit: string; label: string }>();
  const incompatibleMaterials = new Set<string>();
  let laborCost = 0;

  for (const selected of selectedParts) {
    const component = components.find((entry) => entry.id === selected.componentId);
    if (!component || selected.quantity <= 0) continue;
    const selectedLength =
      selected.length !== null && Number.isFinite(selected.length) && selected.length > 0
        ? selected.length
        : null;
    const standardLength =
      component.length == null
        ? null
        : convertMaterialQuantity(component.length, component.lengthUnit, selected.lengthUnit);
    const lengthScale =
      standardLength && selectedLength !== null && standardLength > 0
        ? selectedLength / standardLength
        : 1;
    laborCost += component.laborCost * selected.quantity;

    for (const use of component.materialUse) {
      const cost = materialCosts.find((entry) => entry.materialKey === use.materialKey);
      const useLengthScale =
        use.scaleWithLength === undefined || use.scaleWithLength ? lengthScale : 1;
      const converted = convertMaterialQuantity(
        use.quantity * selected.quantity * useLengthScale,
        use.unit,
        cost?.unit ?? use.unit,
      );
      if (converted === null) {
        incompatibleMaterials.add(use.materialKey);
        continue;
      }
      const current = materials.get(use.materialKey);
      materials.set(use.materialKey, {
        quantity: (current?.quantity ?? 0) + converted,
        unit: cost?.unit ?? use.unit,
        label: cost?.label || use.materialKey,
      });
    }
  }

  return {
    materials,
    laborCost: roundSofaMoney(laborCost),
    incompatibleMaterials: [...incompatibleMaterials],
  };
}

export function scaleSofaConsumption(model: QworxWorkshopModel, dimensions: SofaDimensions) {
  const lengthRatio = dimensions.lengthCm / num(model.standardLengthCm);
  const widthRatio = dimensions.widthCm / num(model.standardWidthCm);
  const seatRatio = dimensions.seatCount / num(model.seatCount);
  const quantities = Object.fromEntries(
    sofaMaterials.map(({ key, field }) => [
      key,
      num(model[field]) * (key === "fabric" ? lengthRatio * widthRatio : seatRatio),
    ]),
  ) as Record<SofaMaterialKey, number>;
  return {
    lengthRatio,
    widthRatio,
    seatRatio,
    quantities,
    laborCost: num(model.laborCost) * seatRatio,
  };
}

export function calculateSofaPrice(input: {
  materialsTotal: number;
  laborCost: number;
  sponsorMode: "direct" | "campaign";
  sponsorAmount: number;
  campaignOrders: number;
  deliveryCost: number;
  profitMargin: number;
}) {
  const sponsorShare = roundSofaMoney(
    input.sponsorMode === "direct"
      ? Math.max(0, input.sponsorAmount)
      : Math.max(0, input.sponsorAmount) / Math.max(1, input.campaignOrders),
  );
  const trueCost = roundSofaMoney(
    input.materialsTotal + input.laborCost + sponsorShare + Math.max(0, input.deliveryCost),
  );
  const suggestedSale = roundSofaMoney(trueCost * (1 + Math.max(0, input.profitMargin) / 100));
  return {
    sponsorShare,
    trueCost,
    suggestedSale,
    profit: roundSofaMoney(suggestedSale - trueCost),
  };
}

export function calculateCustomSalePrice(input: {
  materialsTotal: number;
  laborCost: number;
  marginPercent: number;
  manualSalePrice?: number | null;
}) {
  const trueCost = roundSofaMoney(input.materialsTotal + input.laborCost);
  const suggestedSale = roundSofaMoney(trueCost * (1 + Math.max(0, input.marginPercent) / 100));
  const salePrice =
    input.manualSalePrice == null || !Number.isFinite(input.manualSalePrice)
      ? suggestedSale
      : Math.max(0, roundSofaMoney(input.manualSalePrice));
  return {
    trueCost,
    suggestedSale,
    salePrice,
    profit: roundSofaMoney(salePrice - trueCost),
  };
}

export function getRequiredMaterialQuantity(
  materialQuantity: number,
  convertedQuantity: number | null,
): number {
  return convertedQuantity ?? materialQuantity;
}

export function hasSufficientMaterialStock(
  stock: number | null,
  requiredQuantity: number,
): boolean | null {
  return stock === null ? null : stock >= requiredQuantity;
}
