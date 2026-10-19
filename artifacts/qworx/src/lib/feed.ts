import type { TranslationKey } from "./i18n";

import boucleImg from "@/assets/feed-boucle.jpg";
import workerSofaImg from "@/assets/feed-worker-sofa.jpg";
import truckImg from "@/assets/feed-truck.jpg";
import workshopSofaImg from "@/assets/feed-workshop-sofa.jpg";
import showroomImg from "@/assets/feed-showroom.jpg";
import avatarMessaoud from "@/assets/avatar-messaoud.jpg";
import avatarSamir from "@/assets/avatar-samir.jpg";
import avatarKaci from "@/assets/avatar-kaci.jpg";
import avatarNour from "@/assets/avatar-nour.jpg";
import avatarBahdja from "@/assets/avatar-bahdja.jpg";

export type FeedRole = "supplier" | "worker" | "transporter" | "workshop" | "showroom";
export type FeedAction = "call" | "message" | "location" | "save" | "viewProfile" | "contactDriver";

/* ---- Feed card actions (Save / Share / View Profile + one contextual) ---- */

export type ContextAction =
  | "requestMaterials"
  | "contactHire"
  | "requestTransport"
  | "visitWorkshop"
  | "viewProducts";

export const contextAction: Record<FeedRole, ContextAction> = {
  supplier: "requestMaterials",
  worker: "contactHire",
  transporter: "requestTransport",
  workshop: "visitWorkshop",
  showroom: "viewProducts",
};

export const contextActionKey: Record<ContextAction, TranslationKey> = {
  requestMaterials: "feed.action.requestMaterials",
  contactHire: "feed.action.contactHire",
  requestTransport: "feed.action.requestTransport",
  visitWorkshop: "feed.action.visitWorkshop",
  viewProducts: "feed.action.viewProducts",
};

export const contextActionEmoji: Record<ContextAction, string> = {
  requestMaterials: "📦",
  contactHire: "💼",
  requestTransport: "🚚",
  visitWorkshop: "🏭",
  viewProducts: "🛋",
};


export type FeedComment = {
  id: string;
  author: string;
  role: FeedRole;
  timeKey: TranslationKey;
  timeCount: number;
  bodyKey: TranslationKey;
};

export type FeedPost = {
  id: string;
  author: string;
  avatar: string;
  profileId: string;
  role: FeedRole;
  location: string;
  phone: string;
  timeKey: TranslationKey;
  timeCount: number;
  image: string;
  images: string[];
  imageAlt: string;
  media: "image" | "video";
  videoDuration?: string;
  views: number;
  saves: number;
  promo?: "sponsored" | "featured";
  captionKey: TranslationKey;
  captionText?: string;
  descriptionKey: TranslationKey;
  descriptionText?: string;
  publishedAt?: string;
  supplierProduct?: import("./suppliers").Material;
  isDemo?: boolean;
  hashtags: string[];
  rating: number;
  jobs: number;
  responseKey: TranslationKey;
  verified: boolean;
  comments: FeedComment[];
  actions: FeedAction[];
};


export const roleKey: Record<FeedRole, TranslationKey> = {
  supplier: "feed.role.supplier",
  worker: "feed.role.worker",
  transporter: "feed.role.transporter",
  workshop: "feed.role.workshop",
  showroom: "feed.role.showroom",
};

export const actionKey: Record<FeedAction, TranslationKey> = {
  call: "feed.action.call",
  message: "feed.action.message",
  location: "feed.action.location",
  save: "feed.action.save",
  viewProfile: "feed.action.viewProfile",
  contactDriver: "feed.action.contactDriver",
};

/* ---- Post details actions (per publisher type) ---- */

export type DetailAction =
  | "contactSupplier"
  | "requestQuote"
  | "saveSupplier"
  | "contactWorker"
  | "viewPortfolio"
  | "inviteToWork"
  | "saveWorker"
  | "contactDriver"
  | "requestTransport"
  | "saveTransporter"
  | "contactWorkshop"
  | "viewWorkshop"
  | "contactShowroom"
  | "viewProducts"
  | "save"
  | "share";

export const detailActionKey: Record<DetailAction, TranslationKey> = {
  contactSupplier: "post.action.contactSupplier",
  requestQuote: "post.action.requestQuote",
  saveSupplier: "post.action.saveSupplier",
  contactWorker: "post.action.contactWorker",
  viewPortfolio: "post.action.viewPortfolio",
  inviteToWork: "post.action.inviteToWork",
  saveWorker: "post.action.saveWorker",
  contactDriver: "post.action.contactDriver",
  requestTransport: "post.action.requestTransport",
  saveTransporter: "post.action.saveTransporter",
  contactWorkshop: "post.action.contactWorkshop",
  viewWorkshop: "post.action.viewWorkshop",
  contactShowroom: "post.action.contactShowroom",
  viewProducts: "post.action.viewProducts",
  save: "post.action.save",
  share: "post.action.share",
};

export const detailActions: Record<FeedRole, DetailAction[]> = {
  supplier: ["contactSupplier", "requestQuote", "saveSupplier", "share"],
  worker: ["contactWorker", "viewPortfolio", "inviteToWork", "saveWorker", "share"],
  transporter: ["contactDriver", "requestTransport", "saveTransporter", "share"],
  workshop: ["contactWorkshop", "viewWorkshop", "save", "share"],
  showroom: ["contactShowroom", "viewProducts", "save", "share"],
};

export const saveActions: DetailAction[] = [
  "save",
  "saveSupplier",
  "saveWorker",
  "saveTransporter",
];


export const feedPosts: FeedPost[] = [
  {
    id: "f1",
    avatar: avatarMessaoud,
    profileId: "messaoud",
    media: "image",
    views: 1840,
    saves: 96,
    promo: "featured",
    author: "Messaoud Textile",
    role: "supplier",
    location: "Bordj Bou Arreridj",
    phone: "0555 21 44 08",
    timeKey: "feed.time.minutes",
    timeCount: 35,
    image: boucleImg,
    images: [boucleImg, workshopSofaImg, showroomImg],
    imageAlt: "Rolls of bouclé upholstery fabric in five colors",
    captionKey: "feed.caption.boucle",
    descriptionKey: "post.desc.boucle",
    hashtags: ["#boucle", "#tissu", "#gros", "#setif"],
    rating: 4.8,
    jobs: 214,
    responseKey: "post.responseFast",
    verified: true,
    comments: [
      {
        id: "c1",
        author: "Atelier Nour",
        role: "workshop",
        timeKey: "feed.time.minutes",
        timeCount: 12,
        bodyKey: "post.comment.price",
      },
      {
        id: "c2",
        author: "Atelier Mohamed",
        role: "workshop",
        timeKey: "feed.time.hours",
        timeCount: 1,
        bodyKey: "post.comment.availability",
      },
    ],
    actions: ["call", "message", "location", "save"],
    isDemo: true,
  },
  {
    id: "f2",
    avatar: avatarSamir,
    profileId: "samir",
    media: "video",
    videoDuration: "0:42",
    views: 2310,
    saves: 148,
    author: "Samir Belkacem",
    role: "worker",
    location: "Bordj Bou Arreridj",
    phone: "0661 07 92 33",
    timeKey: "feed.time.hours",
    timeCount: 2,
    image: workerSofaImg,
    images: [workerSofaImg, workshopSofaImg],
    imageAlt: "Finished beige sofa in a furniture workshop",
    captionKey: "feed.caption.worker",
    descriptionKey: "post.desc.worker",
    hashtags: ["#tapissier", "#evada", "#disponible"],
    rating: 4.9,
    jobs: 138,
    responseKey: "post.responseMedium",
    verified: true,
    comments: [
      {
        id: "c3",
        author: "Atelier Nour",
        role: "workshop",
        timeKey: "feed.time.hours",
        timeCount: 1,
        bodyKey: "post.comment.leadtime",
      },
    ],
    actions: ["viewProfile", "call", "save"],
  },
  {
    id: "f3",
    avatar: avatarKaci,
    profileId: "kaci",
    media: "image",
    views: 970,
    saves: 41,
    author: "Transport Kaci",
    role: "transporter",
    location: "Sétif → Bordj Bou Arreridj",
    phone: "0770 55 18 62",
    timeKey: "feed.time.hours",
    timeCount: 5,
    image: truckImg,
    images: [truckImg],
    imageAlt: "Delivery truck loaded with furniture",
    captionKey: "feed.caption.transport",
    descriptionKey: "post.desc.transport",
    hashtags: ["#transport", "#livraison", "#camion"],
    rating: 4.6,
    jobs: 302,
    responseKey: "post.responseFast",
    verified: false,
    comments: [
      {
        id: "c4",
        author: "Showroom El Bahdja",
        role: "showroom",
        timeKey: "feed.time.hours",
        timeCount: 3,
        bodyKey: "post.comment.delivery",
      },
    ],
    actions: ["contactDriver", "location", "save"],
  },
  {
    id: "f4",
    avatar: avatarNour,
    profileId: "nour",
    media: "video",
    videoDuration: "1:15",
    views: 1520,
    saves: 73,
    author: "Atelier Nour",
    role: "workshop",
    location: "El Eulma",
    phone: "0559 33 71 24",
    timeKey: "feed.time.days",
    timeCount: 1,
    image: workshopSofaImg,
    images: [workshopSofaImg, workerSofaImg, boucleImg],
    imageAlt: "Completed green velvet sofa inside a workshop",
    captionKey: "feed.caption.workshop",
    descriptionKey: "post.desc.workshop",
    hashtags: ["#evada", "#velours", "#atelier"],
    rating: 4.7,
    jobs: 96,
    responseKey: "post.responseMedium",
    verified: true,
    comments: [
      {
        id: "c5",
        author: "Samir Belkacem",
        role: "worker",
        timeKey: "feed.time.hours",
        timeCount: 6,
        bodyKey: "post.comment.materials",
      },
    ],
    actions: ["message", "save"],
  },
  {
    id: "f5",
    avatar: avatarBahdja,
    profileId: "bahdja",
    media: "image",
    views: 640,
    saves: 28,
    author: "Showroom El Bahdja",
    role: "showroom",
    location: "Alger",
    phone: "0540 12 66 90",
    timeKey: "feed.time.days",
    timeCount: 2,
    image: showroomImg,
    images: [showroomImg, workshopSofaImg],
    imageAlt: "Modern furniture showroom interior with sofas",
    captionKey: "feed.caption.showroom",
    descriptionKey: "post.desc.showroom",
    hashtags: ["#showroom", "#collection", "#partenariat"],
    rating: 4.5,
    jobs: 74,
    responseKey: "post.responseSlow",
    verified: false,
    comments: [
      {
        id: "c6",
        author: "Atelier Mohamed",
        role: "workshop",
        timeKey: "feed.time.days",
        timeCount: 1,
        bodyKey: "post.comment.price",
      },
    ],
    actions: ["call", "message", "location", "save"],
  },

];

export function getPost(id: string) {
  return feedPosts.find((p) => p.id === id);
}

export function relatedPosts(post: FeedPost) {
  return feedPosts.filter((p) => p.id !== post.id).slice(0, 3);
}
