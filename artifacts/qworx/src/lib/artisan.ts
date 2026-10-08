import type { TranslationKey } from "@/lib/i18n";

import avatarSamir from "@/assets/avatar-samir.jpg";
import feedWorker from "@/assets/feed-worker-sofa.jpg";
import feedBoucle from "@/assets/feed-boucle.jpg";
import matLegs from "@/assets/mat-legs.jpg";
import avatarNour from "@/assets/avatar-nour.jpg";
import avatarBahdja from "@/assets/avatar-bahdja.jpg";
import avatarKaci from "@/assets/avatar-kaci.jpg";
import avatarMessaoud from "@/assets/avatar-messaoud.jpg";
import workshopSofa from "@/assets/feed-workshop-sofa.jpg";
import metalHardware from "@/assets/mat-hardware.jpg";
import woodwork from "@/assets/mat-wood.jpg";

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

export const artisanConnections = [
  {
    id: "atelier-nour",
    image: avatarNour,
    nameKey: "artisan.connections.person.nour" as TranslationKey,
    professionKey: "artisan.connections.profession.workshopOwner" as TranslationKey,
    specialtyKey: "artisan.specialty.upholstery" as TranslationKey,
    cityKey: "artisan.opportunity.locationSetif" as TranslationKey,
    relationshipKey: "artisan.connections.relationship.workedTogether" as TranslationKey,
    descriptionKey: "artisan.connections.description.nour" as TranslationKey,
    kindKey: "artisan.connections.workshop" as TranslationKey,
  },
  {
    id: "bahdja-living",
    image: avatarBahdja,
    nameKey: "artisan.connections.person.bahdja" as TranslationKey,
    professionKey: "artisan.connections.profession.workshopOwner" as TranslationKey,
    specialtyKey: "artisan.specialty.finishing" as TranslationKey,
    cityKey: "artisan.opportunity.locationConstantine" as TranslationKey,
    relationshipKey: "artisan.connections.relationship.connected" as TranslationKey,
    descriptionKey: "artisan.connections.description.bahdja" as TranslationKey,
    kindKey: "artisan.connections.workshop" as TranslationKey,
  },
  {
    id: "kaci-benali",
    image: avatarKaci,
    nameKey: "artisan.connections.person.kaci" as TranslationKey,
    professionKey: "artisan.connections.profession.artisan" as TranslationKey,
    specialtyKey: "artisan.specialty.upholstery" as TranslationKey,
    cityKey: "artisan.opportunity.locationBatna" as TranslationKey,
    relationshipKey: "artisan.connections.relationship.workedTogether" as TranslationKey,
    descriptionKey: "artisan.connections.description.kaci" as TranslationKey,
    kindKey: "artisan.connections.artisan" as TranslationKey,
  },
  {
    id: "messaoud-rahmani",
    image: avatarMessaoud,
    nameKey: "artisan.connections.person.messaoud" as TranslationKey,
    professionKey: "artisan.connections.profession.artisan" as TranslationKey,
    specialtyKey: "artisan.specialty.sewing" as TranslationKey,
    cityKey: "artisan.opportunity.locationBba" as TranslationKey,
    relationshipKey: "artisan.connections.relationship.connected" as TranslationKey,
    descriptionKey: "artisan.connections.description.messaoud" as TranslationKey,
    kindKey: "artisan.connections.artisan" as TranslationKey,
  },
];

export const opportunities = [
  {
    id: "mohamed-upholstery",
    image: workshopSofa,
    workshopKey: "artisan.opportunity.atelierMohamed" as TranslationKey,
    titleKey: "artisan.opportunity.titleMohamed" as TranslationKey,
    workshopSummaryKey: "artisan.opportunity.summaryMohamed" as TranslationKey,
    requiredSkillsKey: "artisan.opportunity.skillsMohamed" as TranslationKey,
    specialtyKey: "artisan.specialty.upholstery" as TranslationKey,
    specialty: "upholstery" as ArtisanSpecialty,
    locationKey: "artisan.opportunity.locationBba" as TranslationKey,
    city: "bba" as const,
    dateKey: "artisan.opportunity.dateTomorrow" as TranslationKey,
    postedKey: "artisan.opportunity.postedToday" as TranslationKey,
    durationKey: "artisan.opportunity.durationFourWeeks" as TranslationKey,
    workTypeKey: "artisan.opportunity.workTypePiece" as TranslationKey,
    scheduleKey: "artisan.opportunity.scheduleMorning" as TranslationKey,
    workType: "piece" as const,
    descriptionKey: "artisan.opportunity.atelierMohamedDesc" as TranslationKey,
    phone: "+213555184210",
  },
  {
    id: "nour-sewing",
    image: avatarNour,
    workshopKey: "artisan.opportunity.atelierNour" as TranslationKey,
    titleKey: "artisan.opportunity.titleNour" as TranslationKey,
    workshopSummaryKey: "artisan.opportunity.summaryNour" as TranslationKey,
    requiredSkillsKey: "artisan.opportunity.skillsNour" as TranslationKey,
    specialtyKey: "artisan.specialty.sewing" as TranslationKey,
    specialty: "sewing" as ArtisanSpecialty,
    locationKey: "artisan.opportunity.locationSetif" as TranslationKey,
    city: "setif" as const,
    dateKey: "artisan.opportunity.dateFriday" as TranslationKey,
    postedKey: "artisan.opportunity.postedTwoDays" as TranslationKey,
    durationKey: "artisan.opportunity.durationTwoWeeks" as TranslationKey,
    workTypeKey: "artisan.opportunity.workTypeProject" as TranslationKey,
    scheduleKey: "artisan.opportunity.scheduleFlexible" as TranslationKey,
    workType: "project" as const,
    descriptionKey: "artisan.opportunity.atelierNourDesc" as TranslationKey,
    phone: "+213555237118",
  },
  {
    id: "metal-welding",
    image: metalHardware,
    workshopKey: "artisan.opportunity.metalWorkshop" as TranslationKey,
    titleKey: "artisan.opportunity.titleMetal" as TranslationKey,
    workshopSummaryKey: "artisan.opportunity.summaryMetal" as TranslationKey,
    requiredSkillsKey: "artisan.opportunity.skillsMetal" as TranslationKey,
    specialtyKey: "artisan.opportunity.specialtyWelder" as TranslationKey,
    specialty: "metalwork" as ArtisanSpecialty,
    locationKey: "artisan.opportunity.locationAlgiers" as TranslationKey,
    city: "algiers" as const,
    dateKey: "artisan.opportunity.dateSaturday" as TranslationKey,
    postedKey: "artisan.opportunity.postedThreeDays" as TranslationKey,
    durationKey: "artisan.opportunity.durationLongTerm" as TranslationKey,
    workTypeKey: "artisan.opportunity.workTypeFullTime" as TranslationKey,
    scheduleKey: "artisan.opportunity.scheduleDay" as TranslationKey,
    workType: "fullTime" as const,
    descriptionKey: "artisan.opportunity.metalWorkshopDesc" as TranslationKey,
    phone: "+213555407226",
  },
  {
    id: "furniture-atar",
    image: woodwork,
    workshopKey: "artisan.opportunity.atelierElBahia" as TranslationKey,
    titleKey: "artisan.opportunity.titleElBahia" as TranslationKey,
    workshopSummaryKey: "artisan.opportunity.summaryElBahia" as TranslationKey,
    requiredSkillsKey: "artisan.opportunity.skillsElBahia" as TranslationKey,
    specialtyKey: "artisan.opportunity.specialtyWoodAtar" as TranslationKey,
    specialty: "woodworking" as ArtisanSpecialty,
    locationKey: "artisan.opportunity.locationBba" as TranslationKey,
    city: "bba" as const,
    dateKey: "artisan.opportunity.dateNextWeek" as TranslationKey,
    postedKey: "artisan.opportunity.postedFiveDays" as TranslationKey,
    durationKey: "artisan.opportunity.durationThreeWeeks" as TranslationKey,
    workTypeKey: "artisan.opportunity.workTypeProject" as TranslationKey,
    scheduleKey: "artisan.opportunity.scheduleDay" as TranslationKey,
    workType: "project" as const,
    descriptionKey: "artisan.opportunity.atelierElBahiaDesc" as TranslationKey,
    phone: "+213555935104",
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