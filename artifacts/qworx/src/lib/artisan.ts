import type { TranslationKey } from "@/lib/i18n";

export type ArtisanSpecialty =
  | "sewing"
  | "upholstery"
  | "woodworking"
  | "decoration"
  | "metalwork"
  | "frames"
  | "finishing"
  | "assembly"
  | "foam"
  | "other";

export type ArtisanProfile = {
  name: string;
  city: string;
  description: string;
  years: string;
  skills: string[];
  available: boolean;
  specialties: ArtisanSpecialty[];
};

export const specialtyOptions: { id: ArtisanSpecialty; labelKey: TranslationKey }[] = [
  { id: "sewing", labelKey: "artisan.specialty.sewing" },
  { id: "upholstery", labelKey: "artisan.specialty.upholstery" },
  { id: "woodworking", labelKey: "artisan.specialty.woodworking" },
  { id: "decoration", labelKey: "artisan.specialty.decoration" },
  { id: "metalwork", labelKey: "artisan.specialty.metalwork" },
  { id: "frames", labelKey: "artisan.specialty.frames" },
  { id: "finishing", labelKey: "artisan.specialty.finishing" },
  { id: "assembly", labelKey: "artisan.specialty.assembly" },
  { id: "foam", labelKey: "artisan.specialty.foam" },
  { id: "other", labelKey: "artisan.specialty.other" },
];

export const defaultArtisanProfile: ArtisanProfile = {
  name: "",
  city: "",
  description: "",
  years: "",
  skills: [],
  available: false,
  specialties: [],
};

export type ArtisanPortfolioItem = {
  id: string;
  image: string;
  media: "photo" | "video";
  titleKey: TranslationKey;
  descriptionKey: TranslationKey;
};

export const portfolioItems: ArtisanPortfolioItem[] = [];
export const artisanAvatar = "";

export type ArtisanConnection = {
  id: string;
  image: string;
  nameKey: TranslationKey;
  professionKey: TranslationKey;
  specialtyKey: TranslationKey;
  cityKey: TranslationKey;
  relationshipKey: TranslationKey;
  descriptionKey: TranslationKey;
  kindKey: TranslationKey;
};

export const artisanConnections: ArtisanConnection[] = [];

export type ArtisanOpportunity = {
  id: string;
  image: string;
  workshopKey: TranslationKey;
  titleKey: TranslationKey;
  workshopSummaryKey: TranslationKey;
  requiredSkillsKey: TranslationKey;
  specialtyKey: TranslationKey;
  specialty: ArtisanSpecialty;
  locationKey: TranslationKey;
  city: string;
  dateKey: TranslationKey;
  postedKey: TranslationKey;
  durationKey: TranslationKey;
  workTypeKey: TranslationKey;
  scheduleKey: TranslationKey;
  workType: string;
  descriptionKey: TranslationKey;
  phone: string;
};

export const opportunities: ArtisanOpportunity[] = [];

const specialtyStorageKey = "qworx.artisan.specialties";
const profileStorageKey = "qworx.artisan.profile";
const appliedStorageKey = "qworx.artisan.applied";

export function readSpecialties(): ArtisanSpecialty[] {
  try {
    const raw = localStorage.getItem(specialtyStorageKey);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed)
      ? parsed.filter((item): item is ArtisanSpecialty =>
          specialtyOptions.some((option) => option.id === item),
        )
      : [];
  } catch {
    return [];
  }
}

export function saveSpecialties(value: ArtisanSpecialty[]) {
  try {
    localStorage.setItem(specialtyStorageKey, JSON.stringify(value));
  } catch {
    /* storage unavailable */
  }
}

export function readArtisanProfile(): ArtisanProfile {
  try {
    const parsed = JSON.parse(localStorage.getItem(profileStorageKey) ?? "null");
    return parsed ? { ...defaultArtisanProfile, ...parsed } : { ...defaultArtisanProfile };
  } catch {
    return { ...defaultArtisanProfile };
  }
}

export function saveArtisanProfile(value: ArtisanProfile) {
  try {
    localStorage.setItem(profileStorageKey, JSON.stringify(value));
  } catch {
    /* storage unavailable */
  }
}

export function readAppliedOpportunities(): string[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(appliedStorageKey) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === "string") : [];
  } catch {
    return [];
  }
}

export function saveAppliedOpportunities(value: string[]) {
  try {
    localStorage.setItem(appliedStorageKey, JSON.stringify(value));
  } catch {
    /* storage unavailable */
  }
}
