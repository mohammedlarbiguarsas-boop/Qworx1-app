const OPEN_WORKSHOP_ORDER_STATUSES = new Set([
  "available",
  "reserved",
  "inProgress",
  "awaitingAcceptance",
  "awaitingFabric",
]);

export function isOpenWorkshopOrderStatus(status: string | null | undefined): boolean {
  return status != null && OPEN_WORKSHOP_ORDER_STATUSES.has(status);
}
