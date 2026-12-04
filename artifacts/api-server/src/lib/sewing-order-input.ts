type SewingOrderInput = {
  title?: unknown;
  modelName?: unknown;
  selectedModelName?: unknown;
  quantity?: unknown;
};

const cleanText = (value: unknown, maxLength: number) =>
  typeof value === "string" ? value.trim().slice(0, maxLength) : "";

export function normalizeSewingOrderInput(input: SewingOrderInput) {
  const requestedTitle = cleanText(input.title, 140);
  const requestedModelName = cleanText(input.modelName, 120);
  const selectedModelName = cleanText(input.selectedModelName, 120);
  const quantityValue =
    input.quantity == null ||
    (typeof input.quantity === "string" && input.quantity.trim() === "")
      ? 1
      : Number(input.quantity);
  const quantity = quantityValue === 0 ? 1 : quantityValue;

  if (
    !Number.isFinite(quantity) ||
    quantity < 0.01 ||
    quantity > 100_000
  ) {
    return null;
  }

  const fallbackTitle =
    requestedTitle || selectedModelName || requestedModelName || "طلب خياطة";
  const fallbackModelName =
    requestedModelName || selectedModelName || requestedTitle || "طلب خياطة";

  return {
    title: fallbackTitle,
    modelName: fallbackModelName,
    quantity,
  };
}
