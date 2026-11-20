import type { QworxWorkshopModel } from "./qworx";

export const sofaMaterials = [
  { key: "wood", field: "woodQuantity", label: "الحطب", defaultUnit: "board" },
  { key: "fabric", field: "fabricQuantity", label: "القماش", defaultUnit: "meter" },
  { key: "foam", field: "foamQuantity", label: "الإسفنج", defaultUnit: "piece" },
  { key: "glue", field: "glueQuantity", label: "الغراء", defaultUnit: "kg" },
  { key: "agrafes", field: "agrafesQuantity", label: "ليزاڤغاف (Agrafes)", defaultUnit: "box" },
] as const;

export type SofaMaterialKey = (typeof sofaMaterials)[number]["key"];
export type SofaDimensions = { lengthCm: number; widthCm: number; seatCount: number };

const num = (value: string | number | null | undefined) => Number(value ?? 0) || 0;
export const roundSofaMoney = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;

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
