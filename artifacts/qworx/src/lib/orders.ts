import type { TranslationKey } from "./i18n";

export type Stage = "carcass" | "foam" | "upholstery" | "assembly" | "ready";
export type Urgency = "urgent" | "tomorrow" | null;

export const stageOrder: Stage[] = ["carcass", "foam", "upholstery", "assembly", "ready"];

export const stageKey: Record<Stage, TranslationKey> = {
  carcass: "stage.carcass",
  foam: "stage.foam",
  upholstery: "stage.upholstery",
  assembly: "stage.assembly",
  ready: "stage.ready",
};

export const stageColor: Record<Stage, string> = {
  carcass: "bg-stage-carcass",
  foam: "bg-stage-foam",
  upholstery: "bg-stage-upholstery",
  assembly: "bg-stage-assembly",
  ready: "bg-stage-ready",
};

export type Order = {
  id: string;
  sofa: string;
  stage: Stage;
  dayKey: TranslationKey;
  daysLeft: number;
  urgency: Urgency;
  customer: string;
  phone: string;
  seats: number;
  fabricKey: TranslationKey;
  colorKey: TranslationKey;
  deposit: string;
  worker: string;
  workerSpecialityKey: TranslationKey;
  deliveryDate: string;
  address: string;
  notes: string | null;
};

// Order records come from PostgreSQL; no sample orders are preloaded in the client.
export const orders: Order[] = [];

export function getOrder(id: string): Order | undefined {
  return orders.find((order) => order.id === id);
}
