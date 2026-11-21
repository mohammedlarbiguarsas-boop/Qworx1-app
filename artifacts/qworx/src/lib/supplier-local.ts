import { useEffect, useState } from "react";

import type { FeedPost } from "@/lib/feed";
import { businesses, getBusiness, type Material } from "@/lib/suppliers";
import { useQworxState } from "@/lib/qworx";
import type { TranslationKey } from "@/lib/i18n";

export type SupplierPost = {
  id: string;
  supplierId: string;
  text: string;
  images: string[];
  createdAt: string;
  productId?: string;
};

const PRODUCTS_PREFIX = "qworx.supplier.products.v1";
const POSTS_PREFIX = "qworx.supplier.posts.v1";
const FAVORITES_KEY = "qworx.supplier.favorites.v1";
const STORE_EVENT = "qworx:supplier-store-updated";

const validAvailability = (value: unknown) =>
  value === "inStock" || value === "limited" || value === "onOrder";

function isMaterial(value: unknown): value is Material {
  if (!value || typeof value !== "object") return false;
  const product = value as Partial<Material>;
  return (
    typeof product.id === "string" &&
    typeof product.image === "string" &&
    validAvailability(product.availability) &&
    (product.name === undefined || typeof product.name === "string") &&
    (product.nameKey === undefined || typeof product.nameKey === "string") &&
    (product.category === undefined || typeof product.category === "string") &&
    (product.categoryKey === undefined || typeof product.categoryKey === "string") &&
    (product.description === undefined || typeof product.description === "string") &&
    (product.details === undefined || typeof product.details === "string") &&
    (product.price === undefined || (typeof product.price === "number" && product.price >= 0)) &&
    (product.priceUnit === undefined || typeof product.priceUnit === "string") &&
    (product.priceHidden === undefined || typeof product.priceHidden === "boolean")
  );
}

function isSupplierPost(value: unknown): value is SupplierPost {
  if (!value || typeof value !== "object") return false;
  const post = value as Partial<SupplierPost>;
  return (
    typeof post.id === "string" &&
    typeof post.supplierId === "string" &&
    typeof post.text === "string" &&
    typeof post.createdAt === "string" &&
    Array.isArray(post.images) &&
    post.images.length > 0 &&
    post.images.length <= 3 &&
    post.images.every((image) => typeof image === "string") &&
    (post.productId === undefined || typeof post.productId === "string")
  );
}

function productStorageKey(supplierId: string) {
  return `${PRODUCTS_PREFIX}.${supplierId}`;
}

function postStorageKey(supplierId: string) {
  return `${POSTS_PREFIX}.${supplierId}`;
}

function getSeedProducts(supplierId: string) {
  return getBusiness(supplierId)?.materials ?? [];
}

function readArray<T>(key: string, validate: (value: unknown) => value is T): T[] | null {
  if (typeof window === "undefined") return null;
  try {
    const stored = window.localStorage.getItem(key);
    if (stored === null) return null;
    const value: unknown = JSON.parse(stored);
    return Array.isArray(value) && value.every(validate) ? value : null;
  } catch {
    return null;
  }
}

/** Read old browser data only for legacy post migration and links. */
export function readSupplierProducts(supplierId: string): Material[] {
  return readArray(productStorageKey(supplierId), isMaterial) ?? getSeedProducts(supplierId);
}

/** Only read products explicitly written by the legacy editor, never its fixture fallback. */
export function readSavedSupplierProducts(supplierId: string): Material[] {
  const saved = readArray(productStorageKey(supplierId), isMaterial);
  if (!saved) return [];
  const fixtureIds = new Set(getSeedProducts(supplierId).map((product) => product.id));
  return saved.filter((product) => !fixtureIds.has(product.id));
}

export function clearSavedSupplierProducts(supplierId: string): boolean {
  if (typeof window === "undefined") return false;
  const saved = readArray(productStorageKey(supplierId), isMaterial);
  if (!saved) return false;
  const fixtureIds = new Set(getSeedProducts(supplierId).map((product) => product.id));
  if (saved.some((product) => fixtureIds.has(product.id))) return false;
  try {
    window.localStorage.removeItem(productStorageKey(supplierId));
    notifyStore();
    return true;
  } catch {
    return false;
  }
}

function readSupplierPostsFor(supplierId: string): SupplierPost[] {
  const posts = readArray(postStorageKey(supplierId), isSupplierPost) ?? [];
  return posts.filter((post) => post.supplierId === supplierId);
}

export function readSupplierPosts(supplierId?: string): SupplierPost[] {
  if (supplierId) return readSupplierPostsFor(supplierId);
  return businesses
    .filter((business) => business.role === "supplier")
    .flatMap((business) => readSupplierPostsFor(business.id));
}

function notifyStore() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(STORE_EVENT));
}

/** Clear old browser-only posts after their media and text have reached the shared feed. */
export function clearLegacySupplierPosts(supplierId: string): boolean {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.removeItem(postStorageKey(supplierId));
    notifyStore();
    return true;
  } catch {
    return false;
  }
}

export function readSupplierFavorites(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const stored: unknown = JSON.parse(window.localStorage.getItem(FAVORITES_KEY) ?? "[]");
    const validIds = new Set(
      businesses.filter((business) => business.role === "supplier").map((business) => business.id),
    );
    return Array.isArray(stored)
      ? [
          ...new Set(
            stored.filter((id): id is string => typeof id === "string" && validIds.has(id)),
          ),
        ]
      : [];
  } catch {
    return [];
  }
}

export function saveSupplierFavorites(favorites: string[]): boolean {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites));
    notifyStore();
    return true;
  } catch {
    return false;
  }
}

export function useSupplierPosts(supplierId?: string) {
  const [posts, setPosts] = useState<SupplierPost[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const refresh = () => {
      setPosts(readSupplierPosts(supplierId));
      setReady(true);
    };
    refresh();
    window.addEventListener(STORE_EVENT, refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener(STORE_EVENT, refresh);
      window.removeEventListener("storage", refresh);
    };
  }, [supplierId]);

  return { posts, setPosts, ready };
}

export function useSupplierFavorites() {
  const { state, isLoading, action } = useQworxState();
  const [demoFavorites, setDemoFavorites] = useState<string[]>([]);

  useEffect(() => {
    const refresh = () => {
      setDemoFavorites(readSupplierFavorites().filter((id) => getBusiness(id)?.demoData === true));
    };
    refresh();
    window.addEventListener(STORE_EVENT, refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener(STORE_EVENT, refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);

  const savedSupplierIds = (state?.savedProfiles ?? [])
    .filter((profile) => profile.role === "supplier")
    .map((profile) => profile.id);
  const favorites = [...new Set([...savedSupplierIds, ...demoFavorites])];
  const ready = Boolean(state) && !isLoading;

  const toggleFavorite = async (supplierId: string) => {
    const demoSupplier = getBusiness(supplierId);
    if (demoSupplier?.role === "supplier" && demoSupplier.demoData) {
      const current = readSupplierFavorites();
      const next = current.includes(supplierId)
        ? current.filter((id) => id !== supplierId)
        : [...current, supplierId];
      if (!saveSupplierFavorites(next)) throw new Error("Could not save demo favorite");
      setDemoFavorites(next.filter((id) => getBusiness(id)?.demoData === true));
      return;
    }

    const remoteSupplierExists =
      (state?.profile?.id === supplierId && state.profile.role === "supplier") ||
      state?.supplierDirectory?.some((supplier) => supplier.id === supplierId);
    if (!ready || !remoteSupplierExists) {
      throw new Error("Supplier is not available to save");
    }
    await action.mutateAsync({
      data: { action: "toggleSavedProfile", data: { profileId: supplierId } },
    });
  };

  return {
    favorites,
    ready,
    isSaving: action.isPending,
    isFavorite: (supplierId: string) => favorites.includes(supplierId),
    toggleFavorite,
  };
}

function productName(product: Material) {
  return product.name ?? product.nameKey;
}

export function supplierPostToFeedPost(post: SupplierPost): FeedPost | null {
  const business = getBusiness(post.supplierId);
  const image = post.images[0];
  if (!business || !image) return null;
  const supplierProduct = post.productId
    ? readSupplierProducts(post.supplierId).find((product) => product.id === post.productId)
    : undefined;

  return {
    id: post.id,
    author: business.name,
    avatar: business.logo,
    profileId: business.id,
    role: "supplier",
    location: business.city,
    phone: business.phone,
    timeKey: "feed.time.days",
    timeCount: 0,
    image,
    images: post.images,
    imageAlt: supplierProduct
      ? String(productName(supplierProduct) ?? business.name)
      : business.name,
    media: "image",
    views: 0,
    saves: 0,
    captionKey: "supplier.postContent" as TranslationKey,
    captionText: post.text,
    descriptionKey: "supplier.postContent" as TranslationKey,
    descriptionText: post.text,
    publishedAt: post.createdAt,
    ...(supplierProduct ? { supplierProduct } : {}),
    isDemo: false,
    hashtags: [],
    rating: business.rating,
    jobs: 0,
    responseKey: "post.responseFast",
    verified: business.verified,
    comments: [],
    actions: ["call", "viewProfile", "save"],
  };
}

export function supplierPostsAsFeedPosts(posts: SupplierPost[]): FeedPost[] {
  return posts.map(supplierPostToFeedPost).filter((post): post is FeedPost => post !== null);
}
