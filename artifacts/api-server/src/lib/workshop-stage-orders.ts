export type OrderStageDefinition = {
  key: string;
  label: string;
  position: number;
  active: boolean;
};

export type WorkerStageMembership = {
  workerId: string;
  workshopRoles?: unknown;
};

export type StageOrderWorkerSummary = {
  salonName: string;
  typeName: string;
  dimensions: string;
  priority: "normal" | "urgent";
  waitingForStage?: string;
};

export function selectOrderStages(
  stages: OrderStageDefinition[],
  requestedKeys: unknown,
): OrderStageDefinition[] | null {
  if (!Array.isArray(requestedKeys) || requestedKeys.length === 0) return null;
  const keys = requestedKeys.filter(
    (key): key is string => typeof key === "string" && key.trim().length > 0,
  );
  if (keys.length !== requestedKeys.length || new Set(keys).size !== keys.length) {
    return null;
  }
  const activeByKey = new Map(
    stages.filter((stage) => stage.active).map((stage) => [stage.key, stage]),
  );
  if (keys.some((key) => !activeByKey.has(key))) return null;
  return keys
    .map((key) => activeByKey.get(key)!)
    .sort((left, right) => left.position - right.position);
}

export function makeStageTaskPlan(stages: OrderStageDefinition[]) {
  return stages.map((stage, index) => ({
    stageKey: stage.key,
    status: index === 0 ? "available" : "waiting",
  }));
}

export function nextSelectedStageKey(
  selectedStageKeys: string[],
  completedStageKey: string,
): string | null {
  const currentIndex = selectedStageKeys.indexOf(completedStageKey);
  return currentIndex >= 0 ? selectedStageKeys[currentIndex + 1] ?? null : null;
}

export function canClaimSelectedStageTask(input: {
  selectedStageKeys: string[];
  targetStageKey: string;
  taskStatus: string;
  workerId: string | null;
  bookedFor: unknown;
  workerRoles: unknown;
  priorStageStatuses: Array<{ stageKey: string; status: string }>;
}): boolean {
  const targetIndex = input.selectedStageKeys.indexOf(input.targetStageKey);
  if (
    targetIndex < 0 ||
    input.taskStatus !== "available" ||
    input.workerId !== null ||
    input.bookedFor !== null ||
    !Array.isArray(input.workerRoles) ||
    !input.workerRoles.includes(input.targetStageKey)
  ) {
    return false;
  }

  return input.selectedStageKeys.slice(0, targetIndex).every((stageKey) => {
    const statuses = input.priorStageStatuses
      .filter((prior) => prior.stageKey === stageKey)
      .map((prior) => prior.status);
    return statuses.length > 0 && statuses.every((status) => status === "completed");
  });
}

export function workerCanSeeStage(
  membership: WorkerStageMembership | null | undefined,
  stageKey: string,
): boolean {
  return (
    Array.isArray(membership?.workshopRoles) &&
    membership.workshopRoles.some((role) => role === stageKey)
  );
}

export function workerIdsForStage(
  memberships: WorkerStageMembership[],
  stageKey: string,
): string[] {
  return [
    ...new Set(
      memberships
        .filter((membership) => workerCanSeeStage(membership, stageKey))
        .map((membership) => membership.workerId),
    ),
  ];
}

export function stageReadyNotificationTitle(): string {
  return "طلبية جاهزة لمرحلتك";
}

export function stageOwnerCompletionTitle(
  stageLabel: string,
  orderTitle: string,
): string {
  return `انتهت مرحلة ${stageLabel} من طلبية ${orderTitle}`;
}

export function projectStageOrderSummary(
  order: {
    modelName: string;
    shape: string;
    dimensions: string;
    priority: string;
  },
  waitingForStage?: string,
): StageOrderWorkerSummary {
  return {
    salonName: order.modelName,
    typeName: order.shape,
    dimensions: order.dimensions,
    priority: order.priority === "urgent" ? "urgent" : "normal",
    ...(waitingForStage ? { waitingForStage } : {}),
  };
}

export function projectWorkerStageTask<
  T extends {
    id: string;
    workshopId: string;
    title: string;
    stage: string;
    workerId: string | null;
    status: string;
  },
>(task: T, orderSummary: StageOrderWorkerSummary) {
  return {
    id: task.id,
    workshopId: task.workshopId,
    title: task.title,
    stage: task.stage,
    workerId: task.workerId,
    status: task.status,
    orderSummary,
  };
}
