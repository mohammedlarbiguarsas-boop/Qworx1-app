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

export const orders: Order[] = [
  {
    id: "1",
    sofa: "Evada",
    stage: "upholstery",
    dayKey: "day.thursday",
    daysLeft: 2,
    urgency: null,
    customer: "Karim Halabi",
    phone: "+213 551 240 118",
    seats: 3,
    fabricKey: "fabric.velvet",
    colorKey: "color.beige",
    deposit: "45 000 / 120 000 DA",
    worker: "Samir",
    workerSpecialityKey: "speciality.upholsterer",
    deliveryDate: "Thu, 6 Aug",
    address: "Rue Didouche Mourad, Alger",
    notes: "Customer asked for firmer back cushions.",
  },
  {
    id: "2",
    sofa: "Milano",
    stage: "ready",
    dayKey: "day.tomorrow",
    daysLeft: 1,
    urgency: "tomorrow",
    customer: "Rania Fakhoury",
    phone: "+213 661 887 402",
    seats: 2,
    fabricKey: "fabric.boucle",
    colorKey: "color.ivory",
    deposit: "90 000 / 180 000 DA",
    worker: "Hadi",
    workerSpecialityKey: "speciality.finisher",
    deliveryDate: "Sun, 2 Aug",
    address: "Cité Les Palmiers, Oran",
    notes: null,
  },
  {
    id: "3",
    sofa: "Verona",
    stage: "carcass",
    dayKey: "day.monday",
    daysLeft: 9,
    urgency: null,
    customer: "Elias Nassar",
    phone: "+213 770 512 909",
    seats: 4,
    fabricKey: "fabric.linen",
    colorKey: "color.graphite",
    deposit: "30 000 / 145 000 DA",
    worker: "Nabil",
    workerSpecialityKey: "speciality.carpenter",
    deliveryDate: "Mon, 10 Aug",
    address: "Boulevard Zighoud Youcef, Constantine",
    notes: null,
  },
  {
    id: "4",
    sofa: "Aurora",
    stage: "upholstery",
    dayKey: "day.today",
    daysLeft: 0,
    urgency: "urgent",
    customer: "Layla Chami",
    phone: "+213 555 336 214",
    seats: 3,
    fabricKey: "fabric.chenille",
    colorKey: "color.olive",
    deposit: "100 000 / 160 000 DA",
    worker: "Samir",
    workerSpecialityKey: "speciality.upholsterer",
    deliveryDate: "Sat, 1 Aug",
    address: "Rue de la Liberté, Blida",
    notes: "Deliver before 14:00.",
  },
  {
    id: "5",
    sofa: "Cortina",
    stage: "assembly",
    dayKey: "day.friday",
    daysLeft: 6,
    urgency: null,
    customer: "Georges Aoun",
    phone: "+213 551 902 655",
    seats: 3,
    fabricKey: "fabric.suede",
    colorKey: "color.cognac",
    deposit: "52 000 / 130 000 DA",
    worker: "Hadi",
    workerSpecialityKey: "speciality.finisher",
    deliveryDate: "Fri, 7 Aug",
    address: "Cité 1000 Logements, Sétif",
    notes: null,
  },
  {
    id: "6",
    sofa: "Serena",
    stage: "ready",
    dayKey: "day.saturday",
    daysLeft: 7,
    urgency: null,
    customer: "Maya Khoury",
    phone: "+213 780 145 330",
    seats: 2,
    fabricKey: "fabric.cotton",
    colorKey: "color.pearl",
    deposit: "70 000 / 110 000 DA",
    worker: "Nabil",
    workerSpecialityKey: "speciality.carpenter",
    deliveryDate: "Sat, 8 Aug",
    address: "Rue Emir Abdelkader, Annaba",
    notes: null,
  },
];

export function getOrder(id: string): Order | undefined {
  return orders.find((o) => o.id === id);
}
