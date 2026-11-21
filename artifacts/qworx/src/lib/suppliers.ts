import type { TranslationKey } from "./i18n";
import { feedPosts, type FeedRole } from "./feed";

import avatarMessaoud from "@/assets/avatar-messaoud.jpg";
import avatarSamir from "@/assets/avatar-samir.jpg";
import avatarKaci from "@/assets/avatar-kaci.jpg";
import avatarNour from "@/assets/avatar-nour.jpg";
import avatarBahdja from "@/assets/avatar-bahdja.jpg";

import matVelvet from "@/assets/mat-velvet.jpg";
import matBoucle from "@/assets/mat-boucle.jpg";
import matFoam from "@/assets/mat-foam.jpg";
import matWood from "@/assets/mat-wood.jpg";
import matLegs from "@/assets/mat-legs.jpg";
import matHardware from "@/assets/mat-hardware.jpg";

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

const messaoudMaterials: Material[] = [
  {
    id: "m1",
    nameKey: "mat.velvet",
    categoryKey: "mat.cat.fabric",
    image: matVelvet,
    availability: "inStock",
    priceKey: "mat.perMeter",
    price: 1450,
  },
  {
    id: "m2",
    nameKey: "mat.boucle",
    categoryKey: "mat.cat.fabric",
    image: matBoucle,
    availability: "inStock",
    priceKey: "mat.perMeter",
    price: 1780,
  },
  {
    id: "m3",
    nameKey: "mat.foam25",
    categoryKey: "mat.cat.foam",
    image: matFoam,
    availability: "inStock",
    priceKey: "mat.perSheet",
    price: 5200,
  },
  {
    id: "m4",
    nameKey: "mat.foam35",
    categoryKey: "mat.cat.foam",
    image: matFoam,
    availability: "limited",
    priceKey: "mat.perSheet",
    price: 6900,
  },
  {
    id: "m5",
    nameKey: "mat.wood",
    categoryKey: "mat.cat.wood",
    image: matWood,
    availability: "inStock",
  },
  {
    id: "m6",
    nameKey: "mat.glue",
    categoryKey: "mat.cat.hardware",
    image: matHardware,
    availability: "inStock",
    priceKey: "mat.perUnit",
    price: 950,
  },
  {
    id: "m7",
    nameKey: "mat.accessories",
    categoryKey: "mat.cat.hardware",
    image: matHardware,
    availability: "inStock",
  },
  {
    id: "m8",
    nameKey: "mat.legs",
    categoryKey: "mat.cat.wood",
    image: matLegs,
    availability: "onOrder",
    priceKey: "mat.perUnit",
    price: 320,
  },
  {
    id: "m9",
    nameKey: "mat.hardware",
    categoryKey: "mat.cat.hardware",
    image: matHardware,
    availability: "limited",
  },
];

const baseReviews: Review[] = [
  {
    id: "r1",
    author: "Atelier Nour",
    rating: 5,
    bodyKey: "review.body.1",
    timeKey: "feed.time.days",
    timeCount: 3,
  },
  {
    id: "r2",
    author: "Atelier Mohamed",
    rating: 5,
    bodyKey: "review.body.2",
    timeKey: "feed.time.days",
    timeCount: 6,
  },
  {
    id: "r3",
    author: "Samir Belkacem",
    rating: 4,
    bodyKey: "review.body.4",
    timeKey: "feed.time.days",
    timeCount: 9,
  },
  {
    id: "r4",
    author: "Showroom El Bahdja",
    rating: 5,
    bodyKey: "review.body.3",
    timeKey: "feed.time.days",
    timeCount: 12,
  },
];

export const businesses: BusinessProfile[] = [
  {
    id: "messaoud",
    name: "Messaoud Textile",
    logo: avatarMessaoud,
    role: "supplier",
    verified: true,
    categoryKey: "biz.cat.supplier",
    city: "Bordj Bou Arreridj",
    memberSince: 2012,
    rating: 4.8,
    reviewCount: 128,
    followers: "1.2K",
    phone: "0555 21 44 08",
    descKey: "biz.desc.messaoud",
    hoursKey: "biz.hours.standard",
    deliveryKey: "biz.delivery.east",
    languagesKey: "biz.lang.arfr",
    paymentKeys: ["biz.pay.cash", "biz.pay.transfer", "biz.pay.credit"],
    materials: messaoudMaterials,
    reviews: baseReviews,
    demoData: true,
  },
  {
    id: "samir",
    name: "Samir Belkacem",
    logo: avatarSamir,
    role: "worker",
    verified: true,
    categoryKey: "biz.cat.worker",
    city: "Bordj Bou Arreridj",
    memberSince: 2018,
    rating: 4.9,
    reviewCount: 64,
    followers: "480",
    phone: "0661 07 92 33",
    descKey: "biz.desc.samir",
    hoursKey: "biz.hours.workshop",
    deliveryKey: "biz.delivery.local",
    languagesKey: "biz.lang.arfr",
    paymentKeys: ["biz.pay.cash"],
    materials: [],
    reviews: baseReviews.slice(0, 3),
  },
  {
    id: "kaci",
    name: "Transport Kaci",
    logo: avatarKaci,
    role: "transporter",
    verified: false,
    categoryKey: "biz.cat.transporter",
    city: "Sétif",
    memberSince: 2016,
    rating: 4.6,
    reviewCount: 91,
    followers: "760",
    phone: "0770 55 18 62",
    descKey: "biz.desc.kaci",
    hoursKey: "biz.hours.daily",
    deliveryKey: "biz.delivery.national",
    languagesKey: "biz.lang.arfr",
    paymentKeys: ["biz.pay.cash", "biz.pay.onDelivery"],
    materials: [],
    reviews: baseReviews.slice(1, 4),
  },
  {
    id: "nour",
    name: "Atelier Nour",
    logo: avatarNour,
    role: "workshop",
    verified: true,
    categoryKey: "biz.cat.workshop",
    city: "El Eulma",
    memberSince: 2014,
    rating: 4.7,
    reviewCount: 57,
    followers: "930",
    phone: "0559 33 71 24",
    descKey: "biz.desc.nour",
    hoursKey: "biz.hours.workshop",
    deliveryKey: "biz.delivery.east",
    languagesKey: "biz.lang.arfr",
    paymentKeys: ["biz.pay.cash", "biz.pay.transfer"],
    materials: [],
    reviews: baseReviews.slice(0, 3),
  },
  {
    id: "bahdja",
    name: "Showroom El Bahdja",
    logo: avatarBahdja,
    role: "showroom",
    verified: false,
    categoryKey: "biz.cat.showroom",
    city: "Alger",
    memberSince: 2019,
    rating: 4.5,
    reviewCount: 39,
    followers: "2.4K",
    phone: "0540 12 66 90",
    descKey: "biz.desc.bahdja",
    hoursKey: "biz.hours.showroom",
    deliveryKey: "biz.delivery.center",
    languagesKey: "biz.lang.all",
    paymentKeys: ["biz.pay.cash", "biz.pay.transfer", "biz.pay.onDelivery"],
    materials: [],
    reviews: baseReviews.slice(1, 4),
  },
];

export function getBusiness(id: string) {
  return businesses.find((b) => b.id === id);
}

export function businessPosts(id: string) {
  return feedPosts.filter((p) => p.profileId === id);
}
