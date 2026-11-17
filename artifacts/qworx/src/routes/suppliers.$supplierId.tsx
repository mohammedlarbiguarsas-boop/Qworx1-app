import { useMemo, useState } from "react";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import {
  BadgeCheck,
  Bookmark,
  ChevronLeft,
  MapPin,
  MessageCircle,
  Settings,
  ShoppingCart,
  Star,
} from "lucide-react";

import { useI18n } from "@/lib/i18n";
import { PostCard } from "@/components/ProfessionalFeed";
import { SupplierManagementPanel } from "@/components/SupplierManagementPanel";
import { ProfileEditor, profileImageUrl } from "@/components/ProfileEditor";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useProfession } from "@/lib/profession";
import { useQworxState } from "@/lib/qworx";
import {
  supplierPostsAsFeedPosts,
  useSupplierFavorites,
  useSupplierPosts,
  useSupplierProducts,
} from "@/lib/supplier-local";
import type { FeedPost } from "@/lib/feed";
import type { TranslationKey } from "@/lib/i18n";
import {
  availabilityKey,
  businessPosts,
  getBusiness,
  type BusinessProfile,
  type Material,
} from "@/lib/suppliers";

export const Route = createFileRoute("/suppliers/$supplierId")({
  head: () => ({
    meta: [
      { title: "Supplier Profile — Qworx Business Page" },
      {
        name: "description",
        content:
          "Professional business page for a furniture industry supplier: materials, opening hours, delivery areas, posts and customer reviews.",
      },
      { property: "og:title", content: "Supplier Profile — Qworx Business Page" },
      {
        property: "og:description",
        content: "Materials, business information, posts and reviews of a furniture supplier.",
      },
      { property: "og:type", content: "profile" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ params }): { business: BusinessProfile; posts: FeedPost[] } => {
    const business = getBusiness(params.supplierId) ?? getBusiness("messaoud");
    if (!business) throw notFound();
    return { business, posts: businessPosts(business.id) };
  },
  component: SupplierProfile,
});

function Stars({ rating }: { rating: number }) {
  return (
    <span className="inline-flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          className={`size-[13px] ${
            i <= Math.round(rating) ? "fill-rating text-rating" : "text-border"
          }`}
        />
      ))}
    </span>
  );
}

function materialName(material: Material, t: (key: TranslationKey) => string) {
  return material.name ?? (material.nameKey ? t(material.nameKey) : t("supplier.productDetails"));
}

function materialCategory(material: Material, t: (key: TranslationKey) => string) {
  return material.category ?? (material.categoryKey ? t(material.categoryKey) : "");
}

function MaterialCard({
  material,
  onOpen,
  phone,
  onOrder,
}: {
  material: Material;
  onOpen: () => void;
  phone: string;
  onOrder?: (quantity: number) => void;
}) {
  const { t, locale } = useI18n();
  const [orderQuantity, setOrderQuantity] = useState("1");
  const price =
    material.price !== undefined && !material.priceHidden
      ? material.priceKey
        ? t(material.priceKey, { price: material.price })
        : `${new Intl.NumberFormat(locale).format(material.price)} ${t("supplier.currency")}${material.priceUnit ? ` / ${material.priceUnit}` : ""}`
      : t("supplier.contactForPrice");
  return (
    <div
      className="overflow-hidden rounded-2xl bg-card"
      style={{ boxShadow: "var(--shadow-soft)" }}
    >
      <button type="button" onClick={onOpen} className="block w-full text-start">
        <img
          src={material.image}
          alt={materialName(material, t)}
          loading="lazy"
          width={768}
          height={576}
          className="aspect-[4/3] w-full object-cover"
        />
      </button>
      <div className="px-3.5 pb-3.5 pt-3">
        <button type="button" onClick={onOpen} className="text-start text-[14px] font-bold text-foreground">
          {materialName(material, t)}
        </button>
        <p className="mt-0.5 text-[11.5px] font-medium text-muted-foreground">
          {materialCategory(material, t)}
        </p>
        <div className="mt-2 flex items-center justify-between gap-2">
          <span className="rounded-full bg-surface px-2.5 py-1 text-[11px] font-semibold text-secondary-foreground">
            {t(availabilityKey[material.availability])}
          </span>
          <span className="text-end text-[11px] font-bold text-foreground">{price}</span>
        </div>
        {onOrder ? (
          <div className="mt-3 flex gap-1.5">
            <input aria-label="الكمية المطلوبة" type="number" min="1" step="1" value={orderQuantity} onChange={(event) => setOrderQuantity(event.target.value)} className="w-14 rounded-full border border-border bg-background text-center text-[11px]" />
            <button type="button" onClick={() => onOrder(Math.max(1, Number(orderQuantity) || 1))} className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-foreground py-2 text-[11px] font-semibold text-background active:scale-[0.98]">
              <ShoppingCart className="size-3.5" />اطلب الكمية
            </button>
          </div>
        ) : (
          <a href={`tel:${phone.replace(/\s/g, "")}`} className="mt-3 block w-full rounded-full bg-foreground py-2 text-center text-[12.5px] font-semibold text-background active:scale-[0.98]">
            {t("supplier.request")}
          </a>
        )}
      </div>
    </div>
  );
}

function SupplierProfile() {
  const { t, dir, locale } = useI18n();
  const { business, posts } = Route.useLoaderData() as {
    business: BusinessProfile;
    posts: FeedPost[];
  };
  const { supplierId } = Route.useParams();
  const { profession } = useProfession();
  const { state: cloudState, action: cloudAction } = useQworxState();
  const { products, setProducts } = useSupplierProducts(business.id);
  const { posts: localPosts, setPosts: setLocalPosts } = useSupplierPosts(business.id);
  const { isFavorite, toggleFavorite, ready: favoritesReady } = useSupplierFavorites();
  const [managementOpen, setManagementOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Material | null>(null);
  const [activeTab, setActiveTab] = useState<"posts" | "store">("posts");
  const [activeCategory, setActiveCategory] = useState("");
  const [orderNotice, setOrderNotice] = useState("");
  const favorite = isFavorite(business.id);
  const supplierPosts = [...supplierPostsAsFeedPosts(localPosts), ...posts];
  const listedSupplier = cloudState?.supplierDirectory?.find((supplier) => supplier.id === supplierId);
  const ownProfile = cloudState?.profile?.role === "supplier" && cloudState.profile.id === supplierId
    ? cloudState.profile
    : undefined;
  const profileName = ownProfile?.name ?? listedSupplier?.name ?? business.name;
  const profileAvatar = profileImageUrl(ownProfile?.avatarUrl ?? listedSupplier?.avatarUrl) || business.logo;
  const profileCover = profileImageUrl(ownProfile?.coverUrl ?? listedSupplier?.coverUrl) || business.materials[0]?.image || business.logo;
  const profileCity = ownProfile?.city ?? listedSupplier?.city ?? business.city;
  const profilePhone = ownProfile?.phone ?? listedSupplier?.phone ?? business.phone;
  const phoneHref = `tel:${profilePhone.replace(/\s/g, "")}`;
  const matchingOffers = (cloudState?.supplierOffers ?? []).filter((offer) =>
    cloudState?.profile?.role === "supplier"
      ? offer.supplierId === cloudState.profile.id
      : offer.supplierId === supplierId || offer.supplierName === business.name,
  );
  const storefrontProducts = [
    ...products,
    ...matchingOffers.filter((offer) => !products.some((product) => materialName(product, t).toLowerCase() === offer.materialName.toLowerCase()))
      .map((offer): Material => ({
        id: offer.id,
        name: offer.materialName,
        category: offer.category,
        image: business.materials.find((item) => materialCategory(item, t).toLowerCase().includes(offer.category))?.image ?? business.logo,
        availability: Number(offer.quantity) > 0 ? "inStock" : "onOrder",
        price: Number(offer.unitPrice),
        priceUnit: offer.unit,
      })),
  ];
  const categories = useMemo(
    () => [...new Set(storefrontProducts.map((product) => materialCategory(product, t)).filter(Boolean))],
    [storefrontProducts, t],
  );
  const visibleProducts = activeCategory
    ? storefrontProducts.filter((product) => materialCategory(product, t) === activeCategory)
    : storefrontProducts;
  const requestOffer = (product: Material) => matchingOffers.find((offer) =>
    offer.materialName.toLowerCase() === materialName(product, t).toLowerCase(),
  );
  const placeOrder = async (product: Material, quantity: number) => {
    const offer = requestOffer(product);
    if (!offer) return;
    try {
      await cloudAction.mutateAsync({ data: { action: "createPurchaseOrder", data: { offerId: offer.id, quantity } } });
      setOrderNotice(`تم إرسال طلب ${offer.materialName} إلى المورد.`);
    } catch {
      setOrderNotice("تعذر إرسال الطلب. يرجى تسجيل الدخول كصاحب ورشة.");
    }
  };

  return (
    <div dir={dir} className="min-h-screen bg-background">
      <main className="mx-auto max-w-md px-5 pb-20 pt-12 md:max-w-3xl lg:max-w-5xl">
        <div className="flex items-center justify-between">
          <Link
            to="/"
            aria-label={t("common.back")}
            className="inline-flex size-10 items-center justify-center rounded-full bg-card"
            style={{ boxShadow: "var(--shadow-soft)" }}
          >
            <ChevronLeft className="size-[18px] text-foreground rtl:rotate-180" />
          </Link>
          <Link
            to="/profile"
            aria-label={t("profile.settings")}
            title={t("profile.settings")}
            className="inline-flex size-10 items-center justify-center rounded-full bg-card text-foreground"
            style={{ boxShadow: "var(--shadow-soft)" }}
          >
            <Settings className="size-[17px]" />
          </Link>
        </div>

        <header className="mt-5 overflow-hidden rounded-3xl bg-card" style={{ boxShadow: "var(--shadow-soft)" }}>
          <div className="h-32 overflow-hidden bg-surface sm:h-44">
            <img
              src={profileCover}
              alt=""
              className="h-full w-full object-cover"
            />
          </div>
          <div className="px-4 pb-4 text-center">
            <img
              src={profileAvatar}
              alt={profileName}
              width={512}
              height={512}
              className="-mt-12 mx-auto size-24 rounded-full border-4 border-card object-cover"
            />
            <div className="mt-2 flex items-center justify-center gap-1.5">
              <h1 className="text-[22px] font-extrabold text-foreground">{profileName}</h1>
              {business.verified && !listedSupplier ? (
                <BadgeCheck
                  aria-label={t("supplier.verified")}
                  className="size-[19px] text-primary"
                />
              ) : null}
            </div>
            <p className="mt-1 text-[13.5px] font-semibold text-secondary-foreground">
              {t(business.categoryKey)}
            </p>
            <p className="mt-1 inline-flex items-center gap-1 text-[12.5px] text-muted-foreground">
              <MapPin className="size-[13px]" />
              {profileCity}
            </p>
            <div className="mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[12.5px] text-muted-foreground">
              {listedSupplier ? <span className="text-[12px] font-semibold text-foreground">مورد مسجل</span> : <>
                <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                  <Star className="size-[13px] fill-rating text-rating" />
                  {business.rating.toFixed(1)}
                  <Stars rating={business.rating} />
                </span>
                <span>{t("supplier.followers", { count: business.followers })}</span>
                <span>{t("supplier.memberSince", { year: business.memberSince })}</span>
              </>}
            </div>
            <div className="mt-4 flex gap-2">
              <a href={phoneHref} className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-foreground py-3 text-[13px] font-semibold text-background">
                <MessageCircle className="size-4" />{t("supplier.contact")}
              </a>
              <button
                type="button"
                onClick={() => toggleFavorite(business.id)}
                disabled={!favoritesReady}
                aria-pressed={favorite}
                data-testid="button-supplier-favorite"
                className={`inline-flex flex-1 items-center justify-center gap-2 rounded-full py-3 text-[13px] font-semibold ${favorite ? "bg-primary text-primary-foreground" : "bg-surface text-secondary-foreground"}`}
              >
                <Bookmark className={`size-4 ${favorite ? "fill-current" : ""}`} />
                {t(favorite ? "supplier.saved" : "supplier.save")}
              </button>
            </div>
          </div>
        </header>

        {ownProfile ? <ProfileEditor /> : null}
        {(ownProfile?.bio ?? listedSupplier?.bio) ? <p className="mt-3 rounded-2xl bg-card px-4 py-3 text-[12px] leading-relaxed text-secondary-foreground">{ownProfile?.bio ?? listedSupplier?.bio}</p> : null}

        {business.demoData && !listedSupplier ? (
          <p
            role="note"
            data-testid="supplier-demo-data-notice"
            className="mt-5 rounded-2xl border border-border bg-surface px-4 py-3 text-[12px] leading-relaxed text-secondary-foreground"
          >
            {t("supplier.demoDataNotice")}
          </p>
        ) : null}

        <div className="mt-3 flex flex-wrap gap-2">
          <a
            href={`sms:${business.phone.replace(/\s/g, "")}`}
            className="inline-flex items-center justify-center gap-1.5 rounded-full bg-surface py-3 text-[13px] font-semibold text-secondary-foreground active:scale-[0.98]"
          >
            <MessageCircle className="size-[15px]" />
            {t("supplier.message")}
          </a>
          <a
            href={`https://maps.google.com/?q=${encodeURIComponent(business.city)}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center justify-center gap-1.5 rounded-full bg-surface py-3 text-[13px] font-semibold text-secondary-foreground active:scale-[0.98]"
          >
            <MapPin className="size-[15px]" />
            {t("supplier.location")}
          </a>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Link
            to="/suppliers/favorites"
            data-testid="link-saved-suppliers"
            className="rounded-full bg-surface px-4 py-2.5 text-[12px] font-bold text-secondary-foreground"
          >
            {t("supplier.savedSuppliers")}
          </Link>
          {business.role === "supplier" && profession === "supplier" ? (
            <button
              type="button"
              onClick={() => setManagementOpen(true)}
              data-testid="button-manage-supplier-catalog"
              className="rounded-full bg-foreground px-4 py-2.5 text-[12px] font-bold text-background"
            >
              {t("supplier.manageCatalog")}
            </button>
          ) : null}
        </div>

        <div className="mt-6 grid grid-cols-2 rounded-2xl bg-surface p-1">
          {(["posts", "store"] as const).map((tab) => (
            <button key={tab} type="button" onClick={() => setActiveTab(tab)} aria-pressed={activeTab === tab}
              className={`rounded-xl px-3 py-3 text-[13px] font-bold ${activeTab === tab ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"}`}>
              {t(tab === "posts" ? "supplier.tab.posts" : "supplier.tab.store")}
            </button>
          ))}
        </div>

        {activeTab === "store" ? (
          <section className="mt-4">
            {orderNotice ? <p role="status" className="mb-2 rounded-xl bg-surface px-3 py-2 text-[11px] font-semibold">{orderNotice}</p> : null}
            <div className="flex gap-2 overflow-x-auto pb-2">
              {["", ...categories].map((category) => (
                <button key={category || "all"} type="button" onClick={() => setActiveCategory(category)}
                  aria-pressed={activeCategory === category}
                  className={`shrink-0 rounded-full px-4 py-2 text-[12px] font-semibold ${activeCategory === category ? "bg-foreground text-background" : "bg-surface text-secondary-foreground"}`}>
                  {category || t("supplier.category.all")}
                </button>
              ))}
            </div>
            {visibleProducts.length ? (
              <div className="mt-3 grid grid-cols-2 gap-3">
              {visibleProducts.map((m) => (
                <MaterialCard
                  key={m.id}
                  material={m}
                  phone={business.phone}
                  onOpen={() => setSelectedProduct(m)}
                  {...(requestOffer(m) && profession !== "supplier" ? { onOrder: (quantity: number) => void placeOrder(m, quantity) } : {})}
                />
              ))}
              </div>
            ) : <p className="mt-5 text-center text-[13px] text-muted-foreground">{t("supplier.noProducts")}</p>}
          </section>
        ) : (
        <section className="mt-5">
          <p className="mb-4 text-[13px] leading-relaxed text-secondary-foreground">{t(business.descKey)}</p>
          <div className="space-y-4">
            {supplierPosts.length ? (
              supplierPosts.map((post) => <PostCard key={post.id} post={post} saveAsPost />)
            ) : (
              <p className="text-[13.5px] text-muted-foreground">{t("supplier.noPosts")}</p>
            )}
          </div>
        </section>
        )}

        {!listedSupplier ? <section className="mt-9">
          <h2 className="text-[17px] font-bold text-foreground">{t("supplier.reviews")}</h2>
          <div
            className="mt-3 flex items-center gap-4 rounded-3xl bg-card px-5 py-4"
            style={{ boxShadow: "var(--shadow-soft)" }}
          >
            <p className="text-[30px] font-extrabold leading-none text-foreground">
              {business.rating.toFixed(1)}
            </p>
            <div>
              <Stars rating={business.rating} />
              <p className="mt-1 text-[12.5px] text-muted-foreground">
                {t("supplier.reviewsCount", { count: business.reviewCount })}
              </p>
            </div>
          </div>
          <div className="mt-3 space-y-3 md:grid md:grid-cols-2 md:gap-3 md:space-y-0">
            {business.reviews.map((r) => (
              <div
                key={r.id}
                className="rounded-3xl bg-card px-5 py-4"
                style={{ boxShadow: "var(--shadow-soft)" }}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-[13.5px] font-bold text-foreground">{r.author}</p>
                  <span className="shrink-0 text-[11.5px] text-muted-foreground">
                    {t(r.timeKey, { count: r.timeCount })}
                  </span>
                </div>
                <div className="mt-1">
                  <Stars rating={r.rating} />
                </div>
                <p className="mt-2 text-[13px] leading-relaxed text-secondary-foreground">
                  {t(r.bodyKey)}
                </p>
              </div>
            ))}
          </div>
        </section> : null}
      </main>

      {selectedProduct ? (
        <Dialog open onOpenChange={(open) => !open && setSelectedProduct(null)}>
          <DialogContent className="max-h-[90dvh] overflow-y-auto rounded-3xl sm:max-w-lg">
            <DialogHeader>
              <DialogTitle>{materialName(selectedProduct, t)}</DialogTitle>
              <DialogDescription>{materialCategory(selectedProduct, t)}</DialogDescription>
            </DialogHeader>
            <img
              src={selectedProduct.image}
              alt={materialName(selectedProduct, t)}
              className="max-h-64 w-full rounded-2xl object-cover"
            />
            <p className="text-sm font-bold text-foreground">
              {selectedProduct.price !== undefined && !selectedProduct.priceHidden
                ? selectedProduct.priceKey
                  ? t(selectedProduct.priceKey, { price: selectedProduct.price })
                  : `${new Intl.NumberFormat(locale).format(selectedProduct.price)} ${t("supplier.currency")}${selectedProduct.priceUnit ? ` / ${selectedProduct.priceUnit}` : ""}`
                : t("supplier.contactForPrice")}
            </p>
            {selectedProduct.description ? (
              <p className="text-[13px] leading-relaxed text-secondary-foreground">
                {selectedProduct.description}
              </p>
            ) : null}
            {selectedProduct.details ? (
              <p className="rounded-xl bg-surface p-3 text-[12px] leading-relaxed text-secondary-foreground">
                {selectedProduct.details}
              </p>
            ) : null}
            <a
              href={phoneHref}
              className="rounded-full bg-foreground py-3 text-center text-[13px] font-bold text-background"
            >
              {t("supplier.contact")}
            </a>
          </DialogContent>
        </Dialog>
      ) : null}

      {managementOpen ? (
        <SupplierManagementPanel
          business={business}
          products={products}
          posts={localPosts}
          onProductsChange={setProducts}
          onPostsChange={setLocalPosts}
          onClose={() => setManagementOpen(false)}
        />
      ) : null}
    </div>
  );
}
