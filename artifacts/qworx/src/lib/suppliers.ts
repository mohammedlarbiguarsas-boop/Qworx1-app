import type { TranslationKey } from "./i18n";
import { feedPosts, type FeedRole } from "./feed";

export type Availability = "inStock" | "limited" | "onOrder";

export const availabilityKey: Record<Availability, TranslationKey> = {
  inStock: "supplier.inStock",
  limited: "supplier.limited",
  onOrder: "supplier.onOrder",
};

export type Material = {
  id: string;
  nameKey?: TranslationKey;
  name?: string;
  categoryKey?: TranslationKey;
  category?: string;
  image: string;
  availability: Availability;
  priceKey?: TranslationKey;
  price?: number;
  specialOfferPrice?: number | null;
  priceUnit?: string;
  priceHidden?: boolean;
  quantity?: number;
  description?: string;
  details?: string;
};

export type Review = {
  id: string;
  author: string;
  rating: number;
  bodyKey: TranslationKey;
  timeKey: TranslationKey;
  timeCount: number;
};

export type BusinessProfile = {
  id: string;
  name: string;
  logo: string;
  role: FeedRole;
  verified: boolean;
  categoryKey: TranslationKey;
  city: string;
  memberSince: number;
  rating: number;
  reviewCount: number;
  followers: string;
  phone: string;
  descKey: TranslationKey;
  hoursKey: TranslationKey;
  deliveryKey: TranslationKey;
  languagesKey: TranslationKey;
  paymentKeys: TranslationKey[];
  materials: Material[];
  reviews: Review[];
  demoData?: boolean;
};

// Business records are loaded from the authenticated Qworx API.
export const businesses: BusinessProfile[] = [];

export function getBusiness(id: string) {
  return businesses.find((business) => business.id === id);
}

export function businessPosts(id: string) {
  return feedPosts.filter((post) => post.profileId === id);
}
