import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  BadgeCheck,
  Bookmark,
  ChevronLeft,
  MapPin,
  MessageCircle,
  PackageCheck,
  Pencil,
  ShoppingCart,
  Truck,
} from "lucide-react";

import { ProfileEditor, profileImageUrl } from "@/components/ProfileEditor";
import { ConnectedPostCard } from "@/components/QworxPostCard";
import { PostCard } from "@/components/ProfessionalFeed";
import { SupplierManagementPanel } from "@/components/SupplierManagementPanel";
import { QworxBottomNav } from "@/components/QworxBottomNav";
import { useI18n } from "@/lib/i18n";
import { useProfession } from "@/lib/profession";
import { useQworxState } from "@/lib/qworx";
import { useSupplierFavorites, useSupplierPosts } from "@/lib/supplier-local";
import {
  businessPosts,
  getBusiness,
  type Availability,
  type BusinessProfile,
  type Material,
} from "@/lib/suppliers";

export const Route = createFileRoute("/suppliers/$supplierId")({
  head: () => ({
    meta: [
      { title: "Supplier Profile — Qworx Business Page" },
      {
        name: "description",
        content: "Store information, materials, offers and shared updates from a Qworx supplier.",
      },
      { property: "og:title", content: "Supplier Profile — Qworx Business Page" },
      { property: "og:type", content: "profile" },
    ],
  }),
  component: SupplierProfile,
});

const categoryLabels: Record<string, string> = {
  fabric: "الأقمشة والجلود",
  foam: "الإسفنج",
  wood: "الخشب",
  accessories: "الإكسسوارات",
  general: "مواد متنوعة",
};

function SupplierProfile() {
  const { supplierId } = Route.useParams();
  const { t, dir, locale } = useI18n();
  const { profession } = useProfession();
  const { state: publicState, isLoading, isError, refetch } = useQworxState(supplierId);
  const { state: viewerState, action } = useQworxState();
  const { posts: legacyPosts, setPosts: setLegacyPosts } = useSupplierPosts(supplierId);
  const { isFavorite, toggleFavorite, ready: favoritesReady, isSaving } = useSupplierFavorites();
  const [managementOpen, setManagementOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<"posts" | "store">("store");
  const [activeCategory, setActiveCategory] = useState("");
  const [notice, setNotice] = useState("");

  const account = publicState?.profile?.id === supplierId ? publicState.profile : undefined;
  const directory = publicState?.supplierDirectory?.find((item) => item.id === supplierId);
  const registered = account?.role === "supplier" || Boolean(directory);
  const demo: BusinessProfile | undefined =
    !registered && supplierId === "messaoud" ? getBusiness("messaoud") : undefined;
  const name =
    account?.storeName?.trim() ||
    directory?.storeName?.trim() ||
    account?.name ||
    directory?.name ||
    demo?.name ||
    "";
  const city = account?.city || directory?.city || demo?.city || "";
  const phone = account?.phone || directory?.phone || demo?.phone || "";
  const bio = account?.bio || directory?.bio || "";
  const category = account?.supplierCategory || directory?.supplierCategory || "";
  const categoryLabel =
    categoryLabels[category] ?? (demo ? t(demo.categoryKey) : "مورد مواد تنجيد");
  const avatar = profileImageUrl(account?.avatarUrl || directory?.avatarUrl) || demo?.logo || "";
  const cover =
    profileImageUrl(account?.coverUrl || directory?.coverUrl) ||
    demo?.materials[0]?.image ||
    avatar;
  const ownProfile =
    viewerState?.profile?.role === "supplier" && viewerState.profile.id === supplierId;
  const favorite = isFavorite(supplierId);
  const apiProducts = (publicState?.supplierProducts ?? [])
    .filter((product) => product.supplierId === supplierId)
    .map((product): Material => ({
      id: product.id,
      name: product.name,
      category: product.category,
      image: product.mediaUrl,
      availability: product.availability as Availability,
      ...(product.unitPrice !== null ? { price: Number(product.unitPrice) } : {}),
      priceUnit: product.priceUnit,
      priceHidden: product.priceHidden,
      description: product.description,
      details: product.details,
    }));
  const products = apiProducts.length ? apiProducts : (demo?.materials ?? []);
  const offers = (publicState?.supplierOffers ?? []).filter(
    (offer) => offer.supplierId === supplierId,
  );
  const sharedPosts = (publicState?.posts ?? []).filter(
    (post) => post.workerId === supplierId && post.authorRole === "supplier",
  );
  const categories = [
    ...new Set(
      products.map((product) => product.category).filter((item): item is string => Boolean(item)),
    ),
  ];
  const visibleProducts = activeCategory
    ? products.filter((product) => product.category === activeCategory)
    : products;

  const placeOrder = async (offerId: string, quantity: number, itemName: string) => {
    try {
      await action.mutateAsync({
        data: { action: "createPurchaseOrder", data: { offerId, quantity } },
      });
      setNotice(`تم إرسال طلب ${itemName} إلى المورد.`);
    } catch {
      setNotice("تعذر إرسال الطلب. يرجى تسجيل الدخول كصاحب ورشة.");
    }
  };

  if (isLoading && !publicState) {
    return (
      <div dir={dir} className="min-h-[100dvh] bg-background">
        <main className="mx-auto max-w-3xl space-y-4 px-5 pb-24 pt-8" aria-label="تحميل ملف المورد">
          <div className="h-10 w-10 animate-pulse rounded-full bg-surface" />
          <div className="h-48 animate-pulse rounded-3xl bg-surface" />
          <div className="h-24 animate-pulse rounded-2xl bg-surface" />
          <div className="grid grid-cols-2 gap-3">
            <div className="aspect-[4/3] animate-pulse rounded-2xl bg-surface" />
            <div className="aspect-[4/3] animate-pulse rounded-2xl bg-surface" />
          </div>
        </main>
      </div>
    );
  }

  if (isError && !registered && !demo) {
    return (
      <div dir={dir} className="flex min-h-[70dvh] items-center justify-center bg-background px-6">
        <div className="w-full max-w-sm rounded-3xl border border-border bg-card p-6 text-center">
          <h1 className="text-lg font-extrabold">تعذر تحميل ملف المورد</h1>
          <p className="mt-2 text-sm text-muted-foreground">تحقق من الاتصال ثم أعد المحاولة.</p>
          <button
            type="button"
            data-testid="button-retry-supplier-profile"
            onClick={() => void refetch()}
            className="mt-4 rounded-xl bg-foreground px-5 py-3 text-sm font-bold text-background"
          >
            إعادة المحاولة
          </button>
        </div>
      </div>
    );
  }

  if (!registered && !demo) {
    return (
      <div dir={dir} className="flex min-h-[70dvh] items-center justify-center bg-background px-6">
        <div className="rounded-3xl border border-border bg-card p-6 text-center">
          <h1 className="text-lg font-extrabold">ملف المورد غير متاح</h1>
          <p className="mt-2 text-sm text-muted-foreground">لا توجد بيانات متجر لهذا الحساب.</p>
          <Link
            to="/"
            data-testid="link-back-from-missing-supplier"
            className="mt-4 inline-flex rounded-xl bg-foreground px-5 py-3 text-sm font-bold text-background"
          >
            العودة للرئيسية
          </Link>
        </div>
      </div>
    );
  }

  const paymentTerms =
    account?.supplierPaymentTerms ??
    directory?.supplierPaymentTerms ??
    (demo ? ["cash", "credit"] : []);
  const deliveryAvailable =
    account?.supplierDeliveryAvailable ?? directory?.supplierDeliveryAvailable ?? false;
  const deliveryDetails =
    account?.supplierDeliveryDetails ?? directory?.supplierDeliveryDetails ?? "";
  const telephone = phone ? `tel:${phone.replace(/\s/g, "")}` : undefined;

  return (
    <div dir={dir} className="min-h-[100dvh] bg-background">
      <main className="mx-auto max-w-3xl px-4 pb-24 pt-5 sm:px-6">
        <div className="flex items-center justify-between">
          <Link
            to="/"
            aria-label={t("common.back")}
            data-testid="link-back-from-supplier-profile"
            className="inline-flex size-10 items-center justify-center rounded-full bg-card shadow-sm"
          >
            <ChevronLeft className="size-[18px] rtl:rotate-180" />
          </Link>
          {ownProfile ? (
            <ProfileEditor triggerStyle="icon" />
          ) : (
            <span aria-hidden="true" className="size-10" />
          )}
        </div>

        <header
          className="mt-4 overflow-hidden rounded-[28px] border border-border bg-card shadow-[var(--shadow-soft)]"
          data-testid="section-public-supplier-profile"
        >
          <div className="relative h-36 bg-surface sm:h-52">
            {cover ? (
              <img
                src={cover}
                alt=""
                className="size-full object-cover"
                data-testid="img-supplier-cover"
              />
            ) : (
              <div className="size-full bg-surface" />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-foreground/35 to-transparent" />
            <span className="absolute bottom-3 start-4 rounded-full bg-background/90 px-3 py-1 text-[10px] font-bold text-foreground">
              {demo ? t("supplier.demoDataBadge") : registered ? "مورد مسجل" : "صفحة المورد"}
            </span>
          </div>
          <div className="relative z-10 px-5 pb-5">
            <div className="-mt-10 flex items-end gap-3">
              {avatar ? (
                <img
                  src={avatar}
                  alt={name}
                  className="size-20 rounded-2xl border-4 border-card bg-card object-cover shadow-sm"
                  data-testid="img-supplier-avatar"
                />
              ) : (
                <span className="flex size-20 items-center justify-center rounded-2xl border-4 border-card bg-surface text-2xl font-extrabold">
                  {name.slice(0, 1)}
                </span>
              )}
              <div className="min-w-0 flex-1 pb-1">
                <div className="flex items-center gap-1.5">
                  <h1
                    className="truncate text-xl font-extrabold tracking-tight"
                    data-testid="text-supplier-store-name"
                  >
                    {name}
                  </h1>
                  {demo?.verified ? <BadgeCheck className="size-5 shrink-0 text-primary" /> : null}
                </div>
                <p
                  className="mt-1 text-xs font-semibold text-secondary-foreground"
                  data-testid="text-supplier-category"
                >
                  {categoryLabel}
                </p>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-xs text-muted-foreground">
              {city ? (
                <span className="inline-flex items-center gap-1" data-testid="text-supplier-city">
                  <MapPin className="size-3.5" />
                  {city}
                </span>
              ) : null}
              <span data-testid="text-supplier-payment-terms">
                الدفع:{" "}
                {paymentTerms.length
                  ? paymentTerms.map((term) => (term === "cash" ? "نقداً" : "بالآجل")).join("، ")
                  : "تواصل للاستفسار"}
              </span>
              <span
                className="inline-flex items-center gap-1"
                data-testid="text-supplier-delivery-status"
              >
                <Truck className="size-3.5" />
                {deliveryAvailable ? "التوصيل متاح" : "التوصيل غير محدد"}
              </span>
            </div>
            {deliveryDetails ? (
              <p
                className="mt-2 rounded-xl bg-surface px-3 py-2 text-xs leading-relaxed text-secondary-foreground"
                data-testid="text-supplier-delivery-details"
              >
                {deliveryDetails}
              </p>
            ) : null}
            {bio ? (
              <p
                className="mt-3 text-sm leading-6 text-secondary-foreground"
                data-testid="text-supplier-bio"
              >
                {bio}
              </p>
            ) : null}
            <div className="mt-4 flex gap-2">
              {telephone ? (
                <a
                  href={telephone}
                  data-testid="link-contact-supplier-phone"
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-foreground py-3 text-xs font-bold text-background"
                >
                  <MessageCircle className="size-4" />
                  اتصل بالمورد
                </a>
              ) : null}
              {!ownProfile ? (
                <button
                  type="button"
                  onClick={() =>
                    void toggleFavorite(supplierId).catch(() =>
                      setNotice("تعذر حفظ المورد. تحقق من الاتصال ثم حاول مجدداً."),
                    )
                  }
                  disabled={!favoritesReady || isSaving}
                  aria-pressed={favorite}
                  data-testid="button-supplier-favorite"
                  className={`inline-flex flex-1 items-center justify-center gap-2 rounded-xl py-3 text-xs font-bold ${favorite ? "bg-primary text-primary-foreground" : "bg-surface text-secondary-foreground"}`}
                >
                  <Bookmark className={`size-4 ${favorite ? "fill-current" : ""}`} />
                  {favorite ? t("supplier.saved") : t("supplier.save")}
                </button>
              ) : null}
            </div>
            {ownProfile ? (
              <button
                type="button"
                onClick={() => setManagementOpen(true)}
                data-testid="button-manage-supplier-catalog"
                className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-border bg-surface py-3 text-xs font-extrabold"
              >
                <Pencil className="size-3.5" />
                {t("supplier.manageCatalog")}
              </button>
            ) : null}
          </div>
        </header>

        <div
          className="mt-4 grid grid-cols-2 rounded-2xl bg-surface p-1"
          data-testid="supplier-profile-tabs"
        >
          {(["store", "posts"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              aria-pressed={activeTab === tab}
              data-testid={`button-supplier-tab-${tab}`}
              className={`rounded-xl px-3 py-3 text-[13px] font-bold ${activeTab === tab ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"}`}
            >
              {tab === "store" ? "المتجر والمواد" : "المنشورات"}
            </button>
          ))}
        </div>

        {activeTab === "store" ? (
          <section className="mt-4" data-testid="section-supplier-store">
            {notice ? (
              <p
                role="status"
                data-testid="status-supplier-order"
                className="mb-3 rounded-xl bg-surface px-3 py-2.5 text-xs font-semibold"
              >
                {notice}
              </p>
            ) : null}
            {offers.length ? (
              <section className="mb-5" data-testid="section-supplier-offers">
                <div className="mb-2 flex items-center gap-2">
                  <PackageCheck className="size-4 text-primary" />
                  <h2 className="text-sm font-extrabold">عروض متاحة للورش</h2>
                </div>
                <div className="space-y-2">
                  {offers.map((offer) => (
                    <article
                      key={offer.id}
                      className="flex items-center gap-3 rounded-2xl border border-border bg-card p-3"
                      data-testid={`card-supplier-offer-${offer.id}`}
                    >
                      <div className="min-w-0 flex-1">
                        <h3 className="truncate text-xs font-bold">{offer.materialName}</h3>
                        <p className="mt-1 text-[10px] text-muted-foreground">
                          {offer.category} ·{" "}
                          {new Intl.NumberFormat(locale).format(Number(offer.unitPrice))} دج /{" "}
                          {offer.unit} · المتاح {offer.quantity}
                        </p>
                      </div>
                      {profession === "workshopOwner" && Number(offer.quantity) > 0 ? (
                        <button
                          type="button"
                          onClick={() => void placeOrder(offer.id, 1, offer.materialName)}
                          data-testid={`button-order-supplier-offer-${offer.id}`}
                          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-foreground px-3 py-2.5 text-[10px] font-bold text-background"
                        >
                          <ShoppingCart className="size-3.5" />
                          طلب
                        </button>
                      ) : null}
                    </article>
                  ))}
                </div>
              </section>
            ) : null}
            <div className="flex gap-2 overflow-x-auto pb-2">
              {["", ...categories].map((item) => (
                <button
                  key={item || "all"}
                  type="button"
                  onClick={() => setActiveCategory(item)}
                  aria-pressed={activeCategory === item}
                  data-testid={`button-supplier-category-${item || "all"}`}
                  className={`shrink-0 rounded-full px-4 py-2 text-[11px] font-semibold ${activeCategory === item ? "bg-foreground text-background" : "bg-surface text-secondary-foreground"}`}
                >
                  {item || "كل المواد"}
                </button>
              ))}
            </div>
            {visibleProducts.length ? (
              <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {visibleProducts.map((product) => {
                  const price =
                    product.price !== undefined && !product.priceHidden
                      ? `${new Intl.NumberFormat(locale).format(product.price)} دج${product.priceUnit ? ` / ${product.priceUnit}` : ""}`
                      : "السعر عند الطلب";
                  return (
                    <article
                      key={product.id}
                      className="overflow-hidden rounded-2xl border border-border bg-card"
                      data-testid={`card-supplier-product-${product.id}`}
                    >
                      <img
                        src={profileImageUrl(product.image)}
                        alt={product.name ?? ""}
                        loading="lazy"
                        className="aspect-[4/3] w-full bg-surface object-cover"
                        data-testid={`img-supplier-product-${product.id}`}
                      />
                      <div className="p-3">
                        <h3
                          className="truncate text-[13px] font-extrabold"
                          data-testid={`text-supplier-product-name-${product.id}`}
                        >
                          {product.name}
                        </h3>
                        <p className="mt-0.5 truncate text-[10px] text-muted-foreground">
                          {product.category}
                        </p>
                        <div className="mt-2 flex items-center justify-between gap-2">
                          <span className="rounded-full bg-surface px-2 py-1 text-[9px] font-semibold">
                            {product.availability === "inStock"
                              ? "متوفر"
                              : product.availability === "limited"
                                ? "كمية محدودة"
                                : "حسب الطلب"}
                          </span>
                          <span className="text-[10px] font-bold">{price}</span>
                        </div>
                        {product.description ? (
                          <p className="mt-2 line-clamp-2 text-[10px] leading-relaxed text-secondary-foreground">
                            {product.description}
                          </p>
                        ) : null}
                        {telephone ? (
                          <a
                            href={telephone}
                            data-testid={`link-request-supplier-product-${product.id}`}
                            className="mt-3 block rounded-lg bg-foreground py-2 text-center text-[10px] font-bold text-background"
                          >
                            استفسر عن المنتج
                          </a>
                        ) : null}
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div
                className="mt-4 rounded-2xl border border-dashed border-border bg-card px-5 py-8 text-center"
                data-testid="empty-supplier-products"
              >
                <PackageCheck className="mx-auto size-7 text-muted-foreground" />
                <p className="mt-2 text-sm font-bold">لا توجد منتجات منشورة بعد</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  ستظهر المواد المتاحة هنا عند إضافتها إلى المتجر.
                </p>
              </div>
            )}
          </section>
        ) : (
          <section className="mt-4 space-y-3" data-testid="section-supplier-shared-posts">
            {sharedPosts.length ? (
              sharedPosts.map((post) => <ConnectedPostCard key={post.id} post={post} />)
            ) : demo && businessPosts(demo.id).length ? (
              businessPosts(demo.id).map((post) => <PostCard key={post.id} post={post} />)
            ) : (
              <div
                className="rounded-2xl border border-dashed border-border bg-card px-5 py-8 text-center"
                data-testid="empty-supplier-posts"
              >
                <p className="text-sm font-bold">لا توجد منشورات بعد</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  ستظهر تحديثات المورد المنشورة في شبكة Qworx هنا.
                </p>
              </div>
            )}
          </section>
        )}
      </main>

      {managementOpen && ownProfile ? (
        <SupplierManagementPanel
          business={{ id: supplierId }}
          products={products}
          posts={legacyPosts}
          cloudPosts={sharedPosts}
          onPostsChange={setLegacyPosts}
          onClose={() => setManagementOpen(false)}
        />
      ) : null}
      <QworxBottomNav active="profile" />
    </div>
  );
}
