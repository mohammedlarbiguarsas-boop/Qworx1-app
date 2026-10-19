import { useState } from "react";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import {
  BadgeCheck,
  Banknote,
  Bookmark,
  ChevronLeft,
  Clock,
  Languages,
  MapPin,
  MessageCircle,
  Phone,
  Star,
  Truck,
} from "lucide-react";

import { useI18n } from "@/lib/i18n";
import { PostCard } from "@/components/ProfessionalFeed";
import { SupplierManagementPanel } from "@/components/SupplierManagementPanel";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useProfession } from "@/lib/profession";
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
    const business = getBusiness(params.supplierId);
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
}: {
  material: Material;
  onOpen: () => void;
  phone: string;
}) {
  const { t, locale } = useI18n();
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
        <a
          href={`tel:${phone.replace(/\s/g, "")}`}
          className="mt-3 w-full rounded-full bg-foreground py-2 text-[12.5px] font-semibold text-background active:scale-[0.98]"
        >
          {t("supplier.request")}
        </a>
      </div>
    </div>
  );
}

function InfoRow({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Clock;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-start gap-3 py-3">
      <Icon className="mt-0.5 size-[16px] shrink-0 text-muted-foreground" />
      <div className="min-w-0">
        <p className="text-[11.5px] font-semibold text-muted-foreground">{label}</p>
        <p className="mt-0.5 text-[13.5px] font-medium text-foreground">{value}</p>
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
  const { profession } = useProfession();
  const { products, setProducts } = useSupplierProducts(business.id);
  const { posts: localPosts, setPosts: setLocalPosts } = useSupplierPosts(business.id);
  const { isFavorite, toggleFavorite, ready: favoritesReady } = useSupplierFavorites();
  const [managementOpen, setManagementOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Material | null>(null);
  const favorite = isFavorite(business.id);
  const supplierPosts = [...supplierPostsAsFeedPosts(localPosts), ...posts];
  const phoneHref = `tel:${business.phone.replace(/\s/g, "")}`;

  return (
    <div dir={dir} className="min-h-screen bg-background">
      <main className="mx-auto max-w-md px-5 pb-20 pt-12 md:max-w-3xl lg:max-w-5xl">
        <Link
          to="/"
          aria-label={t("common.back")}
          className="inline-flex size-10 items-center justify-center rounded-full bg-card"
          style={{ boxShadow: "var(--shadow-soft)" }}
        >
          <ChevronLeft className="size-[18px] text-foreground rtl:rotate-180" />
        </Link>

        <header className="mt-6 flex flex-col items-center text-center md:flex-row md:items-start md:gap-6 md:text-start">
          <img
            src={business.logo}
            alt={business.name}
            width={512}
            height={512}
            className="size-24 rounded-3xl object-cover"
            style={{ boxShadow: "var(--shadow-soft)" }}
          />
          <div className="mt-4 md:mt-1">
            <div className="flex items-center justify-center gap-1.5 md:justify-start">
              <h1 className="text-[22px] font-extrabold text-foreground">{business.name}</h1>
              {business.verified ? (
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
              {business.city}
            </p>
            <div className="mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[12.5px] text-muted-foreground md:justify-start">
              <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                <Star className="size-[13px] fill-rating text-rating" />
                {business.rating.toFixed(1)}
              </span>
              <span>{t("supplier.followers", { count: business.followers })}</span>
              <span>{t("supplier.memberSince", { year: business.memberSince })}</span>
            </div>
          </div>
        </header>

        {business.demoData ? (
          <p
            role="note"
            data-testid="supplier-demo-data-notice"
            className="mt-5 rounded-2xl border border-border bg-surface px-4 py-3 text-[12px] leading-relaxed text-secondary-foreground"
          >
            {t("supplier.demoDataNotice")}
          </p>
        ) : null}

        <div className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <a
            href={phoneHref}
            className="inline-flex items-center justify-center gap-1.5 rounded-full bg-foreground py-3 text-[13px] font-semibold text-background active:scale-[0.98]"
          >
            <Phone className="size-[15px]" />
            {t("supplier.contact")}
          </a>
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
          <button
            type="button"
            onClick={() => toggleFavorite(business.id)}
            disabled={!favoritesReady}
            aria-pressed={favorite}
            data-testid="button-supplier-favorite"
            className={`inline-flex items-center justify-center gap-1.5 rounded-full py-3 text-[13px] font-semibold active:scale-[0.98] ${
              favorite
                ? "bg-primary text-primary-foreground"
                : "bg-surface text-secondary-foreground"
            }`}
          >
            <Bookmark className={`size-[15px] ${favorite ? "fill-current" : ""}`} />
            {t(favorite ? "supplier.saved" : "supplier.save")}
          </button>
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

        <section className="mt-9">
          <h2 className="text-[17px] font-bold text-foreground">{t("supplier.about")}</h2>
          <div
            className="mt-3 rounded-3xl bg-card px-5 py-2"
            style={{ boxShadow: "var(--shadow-soft)" }}
          >
            <p className="py-3 text-[13.5px] leading-relaxed text-secondary-foreground">
              {t(business.descKey)}
            </p>
            <div className="divide-y divide-border border-t border-border">
              <InfoRow icon={Clock} label={t("supplier.hours")} value={t(business.hoursKey)} />
              <InfoRow
                icon={Truck}
                label={t("supplier.deliveryAreas")}
                value={t(business.deliveryKey)}
              />
              <InfoRow
                icon={Languages}
                label={t("supplier.languages")}
                value={t(business.languagesKey)}
              />
              <InfoRow
                icon={Banknote}
                label={t("supplier.payment")}
                value={business.paymentKeys.map((k) => t(k)).join(" · ")}
              />
            </div>
          </div>
        </section>

        {products.length > 0 ? (
          <section className="mt-9">
            <h2 className="text-[17px] font-bold text-foreground">{t("supplier.materials")}</h2>
            <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
              {products.map((m) => (
                <MaterialCard
                  key={m.id}
                  material={m}
                  phone={business.phone}
                  onOpen={() => setSelectedProduct(m)}
                />
              ))}
            </div>
          </section>
        ) : null}

        <section className="mt-9">
          <h2 className="text-[17px] font-bold text-foreground">{t("supplier.posts")}</h2>
          <div className="mt-4 space-y-4 md:grid md:grid-cols-2 md:gap-4 md:space-y-0 lg:grid-cols-3">
            {supplierPosts.length ? (
              supplierPosts.map((post) => <PostCard key={post.id} post={post} />)
            ) : (
              <p className="text-[13.5px] text-muted-foreground">{t("supplier.noPosts")}</p>
            )}
          </div>
        </section>

        <section className="mt-9">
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
        </section>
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
