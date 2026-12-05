export type SalonVariantLike = {
  id: string;
  salonId?: string | null;
  salonName?: string | null;
  variantName?: string | null;
  name?: string | null;
  type?: string | null;
  typeLabel?: string | null;
  sofaType?: string | null;
  category?: string | null;
  seatCount?: number | null;
  components?: unknown[];
  materialItems?: unknown[];
};

export type SalonRecordLike = {
  id: string;
  name: string;
};

export type SalonVariantGroup<T extends SalonVariantLike> = {
  id: string;
  name: string;
  variants: T[];
};

const legacyTypeLabels: Record<string, string> = {
  "7-seat": "7 مقاعد",
  "6-seat": "6 مقاعد",
  seven_seats: "7 مقاعد",
  six_seats: "6 مقاعد",
  L: "L",
  corner_l: "L",
  U: "U",
  corner_u: "U",
  normal: "عادي",
  L_madouna: "L بمادونة",
  U_madouna: "U بمادونة",
  other: "نوع آخر",
};

export function salonVariantLabel(model: SalonVariantLike): string {
  if (model.variantName?.trim()) return model.variantName.trim();
  const rawShape = model.sofaType || model.typeLabel || model.type || "normal";
  const shape = legacyTypeLabels[rawShape] ?? rawShape;
  const seats = Number(model.seatCount);
  if (model.seatCount != null && Number.isFinite(seats) && seats > 0) {
    if (shape === `${seats} مقاعد`) return shape;
    return `${shape} · ${seats} مقاعد`;
  }
  if (model.type === "seven_seats" || model.sofaType === "7-seat") return "7 مقاعد";
  if (model.type === "six_seats" || model.sofaType === "6-seat") return "6 مقاعد";
  return shape;
}

export function groupSalonVariants<T extends SalonVariantLike>(
  models: T[],
  salons: SalonRecordLike[] = [],
): SalonVariantGroup<T>[] {
  const groups = new Map<string, SalonVariantGroup<T>>();
  for (const salon of salons) {
    groups.set(salon.id, { id: salon.id, name: salon.name, variants: [] });
  }
  for (const model of models) {
    const id = model.salonId || model.id;
    const existing = groups.get(id);
    if (existing) {
      existing.variants.push(model);
    } else {
      groups.set(id, {
        id,
        name: model.salonName?.trim() || model.name?.trim() || "صالون بلا اسم",
        variants: [model],
      });
    }
  }
  return [...groups.values()].sort((left, right) => left.name.localeCompare(right.name, "ar-DZ"));
}

export function cloneSalonVariant<T extends SalonVariantLike>(model: T): T {
  return {
    ...model,
    components: model.components ? structuredClone(model.components) : model.components,
    materialItems: model.materialItems ? structuredClone(model.materialItems) : model.materialItems,
  };
}

export function removeSalonVariant<T extends SalonVariantLike>(
  group: SalonVariantGroup<T>,
  variantId: string,
): SalonVariantGroup<T> {
  return {
    ...group,
    variants: group.variants.filter((variant) => variant.id !== variantId),
  };
}

export function selectSalonVariant<T extends SalonVariantLike>(
  group: SalonVariantGroup<T> | undefined,
  variantId: string,
): T | null {
  if (!group) return null;
  return group.variants.find((variant) => variant.id === variantId) ?? group.variants[0] ?? null;
}
