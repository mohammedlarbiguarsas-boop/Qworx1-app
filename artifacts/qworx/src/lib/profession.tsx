import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import type { TranslationKey } from "./i18n";

export type Profession =
  | "workshopOwner"
  | "sewing"
  | "wood"
  | "metal"
  | "supplier"
  | "worker"
  | "transporter"
  | "showroom"
  | "customer";

export type ProfessionInfo = {
  id: Profession;
  emoji: string;
  titleKey: TranslationKey;
  descKey: TranslationKey;
};

export function professionTitleKey(role: string): TranslationKey {
  const roleKeys: Record<string, TranslationKey> = {
    workshopOwner: "profession.workshopOwner.title",
    sewing: "profession.sewing.title",
    supplier: "profession.supplier.title",
    worker: "profession.worker.title",
    transporter: "profession.transporter.title",
    showroom: "profession.showroom.title",
    customer: "profession.customer.title",
    workshop: "feed.role.workshop",
    wood: "profession.worker.title",
    metal: "profession.worker.title",
  };
  return roleKeys[role] ?? "search.role.unknown";
}

export const professions: ProfessionInfo[] = [
  {
    id: "workshopOwner",
    emoji: "🛋",
    titleKey: "profession.workshopOwner.title",
    descKey: "profession.workshopOwner.desc",
  },
  {
    id: "sewing",
    emoji: "🧵",
    titleKey: "profession.sewing.title",
    descKey: "profession.sewing.desc",
  },
  {
    id: "supplier",
    emoji: "🏪",
    titleKey: "profession.supplier.title",
    descKey: "profession.supplier.desc",
  },
  {
    id: "worker",
    emoji: "👷",
    titleKey: "profession.worker.title",
    descKey: "profession.worker.desc",
  },
  {
    id: "transporter",
    emoji: "🚚",
    titleKey: "profession.transporter.title",
    descKey: "profession.transporter.desc",
  },
  {
    id: "showroom",
    emoji: "🛍",
    titleKey: "profession.showroom.title",
    descKey: "profession.showroom.desc",
  },
  {
    id: "customer",
    emoji: "👀",
    titleKey: "profession.customer.title",
    descKey: "profession.customer.desc",
  },
];

const knownProfessions: Profession[] = [
  "workshopOwner",
  "sewing",
  "wood",
  "metal",
  "supplier",
  "worker",
  "transporter",
  "showroom",
  "customer",
];

const STORAGE_KEY = "qworx.profession";

export function isKnownProfession(value: string | null | undefined): value is Profession {
  return !!value && knownProfessions.includes(value as Profession);
}

type ProfessionValue = {
  profession: Profession | null;
  ready: boolean;
  setProfession: (p: Profession) => void;
  clearProfession: () => void;
};

const ProfessionContext = createContext<ProfessionValue | null>(null);

export function ProfessionProvider({ children }: { children: ReactNode }) {
  const [profession, setProfessionState] = useState<Profession | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const stored = typeof localStorage !== "undefined" ? localStorage.getItem(STORAGE_KEY) : null;
      if (isKnownProfession(stored)) setProfessionState(stored);
    } catch {
      setProfessionState(null);
    } finally {
      setReady(true);
    }
  }, []);

  const setProfession = useCallback((next: Profession) => {
    setProfessionState(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      /* storage unavailable */
    }
  }, []);

  const clearProfession = useCallback(() => {
    setProfessionState(null);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* storage unavailable */
    }
  }, []);

  const value = useMemo<ProfessionValue>(
    () => ({ profession, ready, setProfession, clearProfession }),
    [profession, ready, setProfession, clearProfession],
  );

  return <ProfessionContext.Provider value={value}>{children}</ProfessionContext.Provider>;
}

export function useProfession() {
  const ctx = useContext(ProfessionContext);
  if (!ctx) throw new Error("useProfession must be used within ProfessionProvider");
  return ctx;
}

/* ---- Personalization ---- */

import type { FeedRole } from "./feed";

// Which feed roles matter most for each profession (ordering, not filtering).
export const feedPriority: Record<Profession, FeedRole[]> = {
  workshopOwner: ["supplier", "worker", "transporter", "workshop", "showroom"],
  sewing: ["workshop", "supplier", "worker", "transporter", "showroom"],
  wood: ["supplier", "workshop", "worker", "transporter", "showroom"],
  metal: ["supplier", "workshop", "worker", "transporter", "showroom"],
  supplier: ["workshop", "showroom", "worker", "transporter", "supplier"],
  worker: ["workshop", "worker", "supplier", "showroom", "transporter"],
  transporter: ["workshop", "showroom", "supplier", "transporter", "worker"],
  showroom: ["workshop", "worker", "supplier", "transporter", "showroom"],
  customer: ["workshop", "showroom", "supplier", "worker", "transporter"],
};

export const searchSuggestions: Record<Profession, TranslationKey[]> = {
  workshopOwner: ["search.fabric", "search.foam", "search.legs", "search.boucle", "search.tools"],
  sewing: ["search.fabric", "search.boucle", "search.thread", "search.sewing", "search.tools"],
  wood: [],
  metal: [],
  supplier: [
    "search.workshops",
    "search.showrooms",
    "search.transport",
    "search.orders",
    "search.tools",
  ],
  worker: ["search.jobs", "search.workshops", "search.sewing", "search.upholstery", "search.tools"],
  transporter: [
    "search.trips",
    "search.workshops",
    "search.showrooms",
    "search.orders",
    "search.fabric",
  ],
  showroom: [
    "search.workshops",
    "search.sofas",
    "search.transport",
    "search.fabric",
    "search.orders",
  ],
  customer: ["search.workshops", "search.sofas", "search.fabric", "search.orders"],
};

export const notificationKey: Record<Profession, TranslationKey> = {
  workshopOwner: "notify.workshopOwner",
  sewing: "notify.sewing",
  wood: "notify.wood",
  metal: "notify.metal",
  supplier: "notify.supplier",
  worker: "notify.worker",
  transporter: "notify.transporter",
  showroom: "notify.showroom",
  customer: "notify.showroom",
};
