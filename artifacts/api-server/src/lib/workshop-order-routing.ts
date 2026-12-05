export type WorkerStageMembership = {
  workshopRoles?: unknown;
  sewingRoles?: unknown;
};

export type OrderStageDestination = {
  stageKey: string;
  destination: "market" | "worker" | "sewing_partner";
  workerId?: string;
  partnerWorkshopId?: string;
  sewingOrderId?: string;
  partnerStatus?: "pending" | "accepted" | "rejected";
  rejectionReason?: string;
};

export function workerStageKeys(membership: WorkerStageMembership | null | undefined) {
  const workshopRoles = Array.isArray(membership?.workshopRoles)
    ? membership.workshopRoles
    : [];
  const sewingRoles = Array.isArray(membership?.sewingRoles)
    ? membership.sewingRoles
    : [];
  return new Set(
    [...workshopRoles, ...sewingRoles].filter(
      (stage): stage is string => typeof stage === "string" && stage.length > 0,
    ),
  );
}

export function workerCanSeeMarketStage(
  membership: WorkerStageMembership | null | undefined,
  stageKey: string,
) {
  return workerStageKeys(membership).has(stageKey);
}

export function workerCanClaimStage(
  membership: WorkerStageMembership | null | undefined,
  stageKey: string,
) {
  return workerCanSeeMarketStage(membership, stageKey);
}

export function canSewingWorkshopRespond(
  order:
    | { workshopId: string; status: string }
    | null
    | undefined,
  sewingWorkshopId: string,
) {
  return Boolean(
    order &&
      order.workshopId === sewingWorkshopId &&
      order.status === "awaitingAcceptance",
  );
}

export function applyPartnerDecision(
  destinations: OrderStageDestination[] | null | undefined,
  input: {
    stageKey: string;
    sewingOrderId: string;
    accepted: boolean;
    reason?: string;
  },
) {
  let matched = false;
  const updated = (Array.isArray(destinations) ? destinations : []).map((entry) => {
    if (
      entry.stageKey !== input.stageKey ||
      entry.sewingOrderId !== input.sewingOrderId ||
      entry.destination !== "sewing_partner" ||
      entry.partnerStatus !== "pending"
    ) {
      return entry;
    }
    matched = true;
    const result: OrderStageDestination = {
      ...entry,
      partnerStatus: input.accepted ? "accepted" as const : "rejected" as const,
    };
    if (input.accepted) {
      delete result.rejectionReason;
    } else if (input.reason?.trim()) {
      result.rejectionReason = input.reason.trim().slice(0, 300);
    } else {
      delete result.rejectionReason;
    }
    return result;
  });
  return matched ? updated : null;
}

export function isSewingStage(stageKey: string, label = "") {
  const value = `${stageKey} ${label}`.toLocaleLowerCase();
  return /sew|stitch|cut|tailor|خياطة|فصالة|تفصيل|قص/.test(value);
}
