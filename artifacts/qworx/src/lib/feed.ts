import type { TranslationKey } from "./i18n";

export type FeedRole = "supplier" | "worker" | "transporter" | "workshop" | "showroom";
export type FeedAction = "call" | "message" | "location" | "save" | "viewProfile" | "contactDriver";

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

export const saveActions: DetailAction[] = ["save", "saveSupplier", "saveWorker", "saveTransporter"];

// Feed content is sourced from the authenticated Qworx API, never from demo fixtures.
export const feedPosts: FeedPost[] = [];

export function getPost(id: string) {
  return feedPosts.find((post) => post.id === id);
}

export function relatedPosts(post: FeedPost) {
  return feedPosts.filter((candidate) => candidate.id !== post.id).slice(0, 3);
}
