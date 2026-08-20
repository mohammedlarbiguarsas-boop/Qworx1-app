import type { TranslationKey } from "@/lib/i18n";

import avatarSamir from "@/assets/avatar-samir.jpg";
import feedWorker from "@/assets/feed-worker-sofa.jpg";
import feedBoucle from "@/assets/feed-boucle.jpg";
import matLegs from "@/assets/mat-legs.jpg";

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
  name: "Samir B.",
  city: "Sétif, Algeria",
  description: "Furniture artisan focused on clean finishing and pieces that last.",
  years: "9",
  skills: ["Precise cutting", "Modern sofa models", "Detail finishing"],
  available: true,
  specialties: ["upholstery", "sewing", "finishing"],
};

export const portfolioItems = [
  {
    id: "evada",
    image: feedWorker,
    media: "photo" as const,
    titleKey: "artisan.profile.workOne" as TranslationKey,
    descriptionKey: "artisan.profile.workOneDesc" as TranslationKey,
  },
  {
    id: "boucle-chair",
    image: feedBoucle,
    media: "video" as const,
    titleKey: "artisan.profile.workTwo" as TranslationKey,
    descriptionKey: "artisan.profile.workTwoDesc" as TranslationKey,
  },
  {
    id: "legs",
    image: matLegs,
    media: "photo" as const,
    titleKey: "artisan.profile.workThree" as TranslationKey,
    descriptionKey: "artisan.profile.workThreeDesc" as TranslationKey,
  },
];

export const artisanAvatar = avatarSamir;

export const opportunities = [
  {
    id: "nour-upholstery",
    workshopKey: "artisan.opportunity.atelierNour" as TranslationKey,
    specialtyKey: "artisan.specialty.upholstery" as TranslationKey,
    locationKey: "artisan.opportunity.locationSetif" as TranslationKey,
    dateKey: "artisan.opportunity.dateTomorrow" as TranslationKey,
    descriptionKey: "artisan.opportunity.atelierNourDesc" as TranslationKey,
    phone: "+213555184210",
  },
  {
    id: "messaoud-sewing",
    workshopKey: "artisan.opportunity.messaoud" as TranslationKey,
    specialtyKey: "artisan.specialty.sewing" as TranslationKey,
    locationKey: "artisan.opportunity.locationBba" as TranslationKey,
    dateKey: "artisan.opportunity.dateFriday" as TranslationKey,
    descriptionKey: "artisan.opportunity.messaoudDesc" as TranslationKey,
    phone: "+213555237118",
  },
  {
    id: "kaddour-metal",
    workshopKey: "artisan.opportunity.kaddour" as TranslationKey,
    specialtyKey: "artisan.specialty.metalwork" as TranslationKey,
    locationKey: "artisan.opportunity.locationBatna" as TranslationKey,
    dateKey: "artisan.opportunity.dateSaturday" as TranslationKey,
    descriptionKey: "artisan.opportunity.kaddourDesc" as TranslationKey,
    phone: "+213555407226",
  },
  {
    id: "bahdja-finishing",
    workshopKey: "artisan.opportunity.bahdja" as TranslationKey,
    specialtyKey: "artisan.specialty.finishing" as TranslationKey,
    locationKey: "artisan.opportunity.locationConstantine" as TranslationKey,
    dateKey: "artisan.opportunity.dateNextWeek" as TranslationKey,
    descriptionKey: "artisan.opportunity.bahdjaDesc" as TranslationKey,
    phone: "+213555935104",
  },
  {
    id: "atar-frames",
    workshopKey: "artisan.opportunity.atar" as TranslationKey,
    specialtyKey: "artisan.specialty.frames" as TranslationKey,
    locationKey: "artisan.opportunity.locationSetif" as TranslationKey,
    dateKey: "artisan.opportunity.dateFlexible" as TranslationKey,
    descriptionKey: "artisan.opportunity.atarDesc" as TranslationKey,
    phone: "+213555816309",
  },
];

const specialtyStorageKey = "qworx.artisan.specialties";
const profileStorageKey = "qworx.artisan.profile";
const appliedStorageKey = "qworx.artisan.applied";

export function readSpecialties(): ArtisanSpecialty[] {
  try {
    const raw = localStorage.getItem(specialtyStorageKey);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((item): item is ArtisanSpecialty => specialtyOptions.some((option) => option.id === item)) : [];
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