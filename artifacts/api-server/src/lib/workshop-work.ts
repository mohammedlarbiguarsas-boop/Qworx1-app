export type WorkshopWorkMode =
  "market" | "assigned" | "self_report" | "owner_record";
export type WorkshopPricingBasis = "unit" | "order" | "manual";
export type WorkshopPayrollPeriod = "weekly" | "biweekly" | "monthly";

export type WorkshopStage = {
  key: string;
  label: string;
  position: number;
  active: boolean;
  workMode: WorkshopWorkMode;
};

export type WorkshopPayrollSettings = {
  payrollPeriod?: string | null;
  payrollStartDay?: number | null;
};

export const legacyWorkshopStages: WorkshopStage[] = [
  {
    key: "carcass",
    label: "الهيكل",
    position: 0,
    active: true,
    workMode: "market",
  },
  {
    key: "foam",
    label: "الإسفنج",
    position: 1,
    active: true,
    workMode: "market",
  },
  {
    key: "upholstery",
    label: "التنجيد",
    position: 2,
    active: true,
    workMode: "market",
  },
  {
    key: "assembly",
    label: "التركيب",
    position: 3,
    active: true,
    workMode: "market",
  },
  {
    key: "ready",
    label: "الإنجاز",
    position: 4,
    active: true,
    workMode: "market",
  },
];

const workModes = new Set<WorkshopWorkMode>([
  "market",
  "assigned",
  "self_report",
  "owner_record",
]);
const pricingBases = new Set<WorkshopPricingBasis>(["unit", "order", "manual"]);
const payrollPeriods = new Set<WorkshopPayrollPeriod>([
  "weekly",
  "biweekly",
  "monthly",
]);

export function validateWorkshopStages(value: unknown): WorkshopStage[] | null {
  if (!Array.isArray(value) || value.length > 40) return null;
  const keys = new Set<string>();
  const stages: WorkshopStage[] = [];
  for (const candidate of value) {
    if (!candidate || typeof candidate !== "object") return null;
    const stage = candidate as Record<string, unknown>;
    const key = typeof stage.key === "string" ? stage.key.trim() : "";
    const label = typeof stage.label === "string" ? stage.label.trim() : "";
    const position = stage.position;
    const mode = stage.workMode;
    if (
      !/^[a-zA-Z0-9_-]{1,48}$/.test(key) ||
      keys.has(key) ||
      !label ||
      label.length > 80 ||
      !Number.isInteger(position) ||
      Number(position) < 0 ||
      Number(position) > 999 ||
      typeof stage.active !== "boolean" ||
      typeof mode !== "string" ||
      !workModes.has(mode as WorkshopWorkMode)
    ) {
      return null;
    }
    keys.add(key);
    stages.push({
      key,
      label,
      position: Number(position),
      active: stage.active,
      workMode: mode as WorkshopWorkMode,
    });
  }
  return stages.sort((left, right) => left.position - right.position);
}

export function getWorkshopStages(
  settings: { stages?: unknown } | null | undefined,
  allowLegacyFallback = true,
): WorkshopStage[] {
  if (!settings) {
    return allowLegacyFallback
      ? legacyWorkshopStages.map((stage) => ({ ...stage }))
      : [];
  }
  return validateWorkshopStages(settings.stages) ?? [];
}

export function isPayrollPeriod(
  value: unknown,
): value is WorkshopPayrollPeriod {
  return (
    typeof value === "string" &&
    payrollPeriods.has(value as WorkshopPayrollPeriod)
  );
}

export function isPricingBasis(value: unknown): value is WorkshopPricingBasis {
  return (
    typeof value === "string" && pricingBases.has(value as WorkshopPricingBasis)
  );
}

export type WorkshopWorkOperation =
  "create_market" | "assign" | "claim" | "self_report" | "owner_record";

const modeOperations: Record<WorkshopWorkMode, WorkshopWorkOperation[]> = {
  market: ["create_market", "claim"],
  assigned: ["assign"],
  self_report: ["self_report"],
  owner_record: ["owner_record"],
};

export function workModeAllows(
  mode: WorkshopWorkMode,
  operation: WorkshopWorkOperation,
) {
  return modeOperations[mode].includes(operation);
}

export function allocateTaskPrice(
  basis: WorkshopPricingBasis,
  priceDzd: number,
  units: number,
): number[] | null {
  const totalCents = Number.isFinite(priceDzd) && priceDzd >= 0
    ? Math.round((priceDzd + Number.EPSILON) * 100)
    : Number.NaN;
  if (
    !Number.isSafeInteger(totalCents) ||
    Math.abs(totalCents / 100 - priceDzd) >= 0.000001 ||
    !Number.isSafeInteger(units) ||
    units < 1 ||
    units > 1000
  ) {
    return null;
  }
  if (basis === "unit") {
    return Array.from({ length: units }, () => totalCents / 100);
  }
  const base = Math.floor(totalCents / units);
  const remainder = totalCents % units;
  return Array.from(
    { length: units },
    (_, index) => (base + (index < remainder ? 1 : 0)) / 100,
  );
}

export function resolveTaskPrice(input: {
  stagePrice?: { basis: string; priceDzd: number } | null;
  modelPrice?: { basis: string; priceDzd: number } | null;
  manualPriceDzd?: number | null;
  units: number;
}): { basis: WorkshopPricingBasis; prices: number[] } | null {
  if (input.manualPriceDzd !== undefined && input.manualPriceDzd !== null) {
    const prices = allocateTaskPrice(
      "manual",
      input.manualPriceDzd,
      input.units,
    );
    return prices ? { basis: "manual", prices } : null;
  }
  const selected = input.modelPrice ?? input.stagePrice;
  if (!selected || !isPricingBasis(selected.basis)) return null;
  if (selected.basis === "manual") return null;
  const prices = allocateTaskPrice(
    selected.basis,
    selected.priceDzd,
    input.units,
  );
  return prices ? { basis: selected.basis, prices } : null;
}

function algiersDateParts(value: Date | string) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Africa/Algiers",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const get = (kind: string) =>
    Number(parts.find((part) => part.type === kind)?.value);
  return { year: get("year"), month: get("month"), day: get("day") };
}

function dateKey(date: Date) {
  return date.toISOString().slice(0, 10);
}

export function payrollPeriodFor(
  value: Date | string,
  settings: WorkshopPayrollSettings | null | undefined,
) {
  const parts = algiersDateParts(value);
  if (!parts) return null;
  const period = isPayrollPeriod(settings?.payrollPeriod)
    ? settings.payrollPeriod
    : "weekly";
  const startDay =
    Number.isInteger(settings?.payrollStartDay) &&
    Number(settings?.payrollStartDay) >= 0 &&
    Number(settings?.payrollStartDay) <= 6
      ? Number(settings?.payrollStartDay)
      : 6;
  const calendarDate = new Date(
    Date.UTC(parts.year, parts.month - 1, parts.day),
  );
  let periodStart: Date;
  let periodEnd: Date;
  if (period === "monthly") {
    periodStart = new Date(Date.UTC(parts.year, parts.month - 1, 1));
    periodEnd = new Date(Date.UTC(parts.year, parts.month, 0));
  } else {
    const weekday = calendarDate.getUTCDay();
    const offset = (weekday - startDay + 7) % 7;
    const weekStart = new Date(calendarDate);
    weekStart.setUTCDate(weekStart.getUTCDate() - offset);
    if (period === "biweekly") {
      const epoch = new Date(Date.UTC(1970, 0, 4));
      epoch.setUTCDate(
        epoch.getUTCDate() + ((startDay - epoch.getUTCDay() + 7) % 7),
      );
      const elapsedDays = Math.floor(
        (weekStart.getTime() - epoch.getTime()) / 86_400_000,
      );
      const blockStart = new Date(epoch);
      blockStart.setUTCDate(
        blockStart.getUTCDate() + Math.floor(elapsedDays / 14) * 14,
      );
      periodStart = blockStart;
      periodEnd = new Date(blockStart);
      periodEnd.setUTCDate(periodEnd.getUTCDate() + 13);
    } else {
      periodStart = weekStart;
      periodEnd = new Date(weekStart);
      periodEnd.setUTCDate(periodEnd.getUTCDate() + 6);
    }
  }
  const start = dateKey(periodStart);
  const end = dateKey(periodEnd);
  return { key: `${period}:${start}`, start, end, period };
}

export function canManageWorkshop(ownerId: string, workshopOwnerId: string) {
  return ownerId.length > 0 && ownerId === workshopOwnerId;
}

export function canWorkerUseWorkshop(input: {
  profileRole: string;
  workerId: string;
  membershipWorkerId?: string | null;
  workshopId: string;
  membershipWorkshopId?: string | null;
}) {
  return (
    input.profileRole === "worker" &&
    input.workerId.length > 0 &&
    input.workerId === input.membershipWorkerId &&
    input.workshopId.length > 0 &&
    input.workshopId === input.membershipWorkshopId
  );
}
