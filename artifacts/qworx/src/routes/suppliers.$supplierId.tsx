import { useState } from "react";
import { createFileRoute, Link, Outlet, useRouterState } from "@tanstack/react-router";
import {
  BadgeCheck,
  Bookmark,
  ChevronLeft,
  MapPin,
  MessageCircle,
  PackageCheck,
  Search,
  ShoppingCart,
  Truck,
} from "lucide-react";

import { ProfileEditor, ProfileImageQuickEdit, profileImageUrl } from "@/components/ProfileEditor";
import { ConnectedPostCard } from "@/components/QworxPostCard";
import { PostCard } from "@/components/ProfessionalFeed";
import { QworxBottomNav } from "@/components/QworxBottomNav";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/lib/i18n";
import { useProfession } from "@/lib/profession";
import { useQworxState } from "@/lib/qworx";
import { useSupplierFavorites } from "@/lib/supplier-local";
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
  const isManagementPath = useRouterState({
    select: (router) => router.location.pathname.endsWith("/manage"),
  });
  const { t, dir, locale } = useI18n();
  const { profession } = useProfession();
  const { state: publicState, isLoading, isError, refetch } = useQworxState(supplierId);
  const { state: viewerState, action } = useQworxState();
  const { isFavorite, toggleFavorite, ready: favoritesReady, isSaving } = useSupplierFavorites();
  const [activeTab, setActiveTab] = useState<"posts" | "store" | "tools" | "relationships">(
    "store",
  );
  const [activeCategory, setActiveCategory] = useState("");
  const [productSearch, setProductSearch] = useState("");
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
  const visibleTab = !ownProfile && activeTab === "tools" ? "store" : activeTab;
  const profileTabs = ownProfile
    ? (["posts", "store", "tools", "relationships"] as const)
    : (["posts", "store", "relationships"] as const);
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
      ...(product.specialOfferPrice !== null
        ? { specialOfferPrice: Number(product.specialOfferPrice) }
        : {}),
      priceUnit: product.priceUnit,
      priceHidden: product.priceHidden,
      description: product.description,
      details: product.details,
      quantity: Number(product.quantity),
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
  const searchedProducts = visibleProducts.filter((product) => {
    const query = productSearch.trim().toLocaleLowerCase();
    return (
      !query ||
      `${product.name ?? ""} ${product.category ?? ""}`.toLocaleLowerCase().includes(query)
    );
  });

  if (isManagementPath) return <Outlet />;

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
      <main className="mx-auto max-w-3xl px-0 pb-24 pt-3 sm:px-6">
        <div className="mx-4 flex items-center justify-between sm:mx-0">
          <Link
            to="/"
            aria-label={t("common.back")}
            data-testid="link-back-from-supplier-profile"
            className="inline-flex size-10 items-center justify-center rounded-full bg-card shadow-sm"
          >
            <ChevronLeft className="size-[18px] rtl:rotate-180" />
          </Link>
          <span aria-hidden="true" className="size-10" />
        </div>

        <header
          className="mt-3 overflow-hidden border-y border-border bg-card shadow-[var(--shadow-soft)] sm:rounded-[28px] sm:border"
          data-testid="section-public-supplier-profile"
        >
          <div className="relative h-40 bg-surface sm:h-56">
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
            {ownProfile ? (
              <div className="absolute end-3 top-3 z-10">
                <ProfileImageQuickEdit kind="cover" />
              </div>
            ) : null}
          </div>
          <div className="relative z-10 px-4 pb-5 sm:px-6">
            <div className="-mt-14 flex justify-center">
              <div className="relative">
                {avatar ? (
                  <img
                    src={avatar}
                    alt={name}
                    className="size-28 rounded-full border-4 border-card bg-card object-cover shadow-md"
                    data-testid="img-supplier-avatar"
                  />
                ) : (
                  <span
                    className="flex size-28 items-center justify-center rounded-full border-4 border-card bg-surface text-3xl font-extrabold shadow-md"
                    data-testid="img-supplier-avatar"
                  >
                    {name.slice(0, 1)}
                  </span>
                )}
                {ownProfile ? (
                  <div className="absolute bottom-0 end-0 z-10">
                    <ProfileImageQuickEdit kind="avatar" />
                  </div>
                ) : null}
              </div>
            </div>
            {ownProfile ? (
              <Link
                to="/suppliers/$supplierId/manage"
                params={{ supplierId }}
                search={{ tab: "posts" }}
                data-testid="link-supplier-quick-publish"
                className="mx-auto mt-2 flex w-fit items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-4 py-2.5 text-xs font-extrabold text-primary transition hover:bg-primary/15"
              >
                <PackageCheck className="size-4" />
                شارك جديداً أو أضف عرضاً
                <ChevronLeft className="size-3.5 rtl:rotate-180" />
              </Link>
            ) : null}
            <div className="mt-3 text-center">
              <div className="flex items-center justify-center gap-1.5">
                <h1
                  className="max-w-[85%] truncate text-xl font-extrabold tracking-tight sm:text-2xl"
                  data-testid="text-supplier-store-name"
                >
                  {name}
                </h1>
                {demo?.verified ? <BadgeCheck className="size-5 shrink-0 text-primary" /> : null}
              </div>
            </div>

            <div className="mt-3 grid grid-cols-3 divide-x divide-border border-y border-border py-3 text-center">
              <div className="px-2">
                <p className="text-sm font-extrabold" data-testid="text-supplier-post-count">
                  {new Intl.NumberFormat(locale).format(sharedPosts.length)}
                </p>
                <p className="mt-0.5 text-[10px] text-muted-foreground">منشور</p>
              </div>
              <div className="px-2">
                <p className="text-sm font-extrabold" data-testid="text-supplier-product-count">
                  {new Intl.NumberFormat(locale).format(products.length)}
                </p>
                <p className="mt-0.5 text-[10px] text-muted-foreground">مادة</p>
              </div>
              <div className="px-2">
                <p className="text-sm font-extrabold" data-testid="text-supplier-offer-count">
                  {new Intl.NumberFormat(locale).format(offers.length)}
                </p>
                <p className="mt-0.5 text-[10px] text-muted-foreground">عرض</p>
              </div>
            </div>

            {bio ? (
              <p
                className="mx-auto mt-3 max-w-xl text-center text-sm leading-6 text-secondary-foreground"
                data-testid="text-supplier-bio"
              >
                {bio}
              </p>
            ) : null}
            <div className="mt-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-[11px] text-muted-foreground">
              <span
                className="inline-flex items-center gap-1.5"
                data-testid="text-supplier-specialty"
              >
                <PackageCheck className="size-3.5 text-primary" />
                {categoryLabel}
              </span>
              {city ? (
                <span className="inline-flex items-center gap-1.5" data-testid="text-supplier-city">
                  <MapPin className="size-3.5 text-primary" />
                  {city}
                </span>
              ) : null}
              <span
                className="inline-flex items-center gap-1.5"
                data-testid="text-supplier-payment-terms"
              >
                {paymentTerms.length
                  ? `الدفع: ${paymentTerms
                      .map((term) =>
                        term === "cash" ? "نقداً" : term === "credit" ? "بالآجل" : "عربون",
                      )
                      .join("، ")}`
                  : "طرق الدفع عند الاستفسار"}
              </span>
              <span
                className="inline-flex items-center gap-1.5"
                data-testid="text-supplier-delivery-status"
              >
                <Truck className="size-3.5 text-primary" />
                {deliveryAvailable ? "التوصيل متاح" : "التوصيل غير محدد"}
              </span>
            </div>
            {deliveryDetails ? (
              <p
                className="mx-auto mt-3 max-w-xl rounded-xl bg-surface px-3 py-2 text-center text-xs leading-relaxed text-secondary-foreground"
                data-testid="text-supplier-delivery-details"
              >
                {deliveryDetails}
              </p>
            ) : null}
            <div className="mt-5 grid grid-cols-2 gap-2">
              {ownProfile ? (
                <>
                  <Link
                    to="/suppliers/$supplierId/manage"
                    params={{ supplierId }}
                    search={{ tab: undefined }}
                    data-testid="button-manage-supplier-catalog"
                    className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-primary px-3 py-3 text-center text-xs font-extrabold text-primary-foreground shadow-sm transition hover:brightness-95"
                  >
                    <PackageCheck className="size-4" />
                    إدارة المحل
                  </Link>
                  <ProfileEditor
                    triggerStyle="button"
                    triggerClassName="mt-0 min-h-12 rounded-xl border border-border bg-surface px-3 py-3 text-xs font-bold text-foreground shadow-none hover:bg-background"
                  />
                </>
              ) : (
                <>
                  {telephone ? (
                    <a
                      href={telephone}
                      data-testid="link-contact-supplier-phone"
                      className="inline-flex items-center justify-center gap-2 rounded-xl bg-foreground py-3 text-xs font-bold text-background"
                    >
                      <MessageCircle className="size-4" />
                      اتصل بالمورد
                    </a>
                  ) : (
                    <Link
                      to="/messages"
                      search={{ profileId: supplierId }}
                      data-testid="link-contact-supplier-message"
                      className="inline-flex items-center justify-center gap-2 rounded-xl bg-foreground py-3 text-xs font-bold text-background"
                    >
                      <MessageCircle className="size-4" />
                      طلب تواصل
                    </Link>
                  )}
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
                    className={`inline-flex items-center justify-center gap-2 rounded-xl py-3 text-xs font-bold ${favorite ? "bg-primary text-primary-foreground" : "bg-surface text-secondary-foreground"}`}
                  >
                    <Bookmark className={`size-4 ${favorite ? "fill-current" : ""}`} />
                    {favorite ? t("supplier.saved") : t("supplier.save")}
                  </button>
                </>
              )}
            </div>
          </div>
        </header>

        <div
          className="mt-4 flex gap-1 overflow-x-auto rounded-2xl bg-surface p-1"
          data-testid="supplier-profile-tabs"
        >
          {profileTabs.map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              aria-pressed={visibleTab === tab}
              data-testid={`button-supplier-tab-${tab}`}
              className={`shrink-0 rounded-xl px-3 py-3 text-[12px] font-bold ${visibleTab === tab ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"}`}
            >
              {tab === "store"
                ? "الكتالوج"
                : tab === "posts"
                  ? "المنشورات"
                  : tab === "tools"
                    ? "الأدوات"
                    : "العلاقات"}
            </button>
          ))}
        </div>

        {visibleTab === "store" ? (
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
                  {offers.map((offer) => {
                    const linkedProduct = products.find(
                      (product) => product.id === offer.productId,
                    );
                    const isSpecialOffer =
                      linkedProduct?.specialOfferPrice != null &&
                      linkedProduct.price != null &&
                      Number(offer.unitPrice) === linkedProduct.specialOfferPrice;
                    return (
                      <article
                        key={offer.id}
                        className="flex items-center gap-3 rounded-2xl border border-border bg-card p-3"
                        data-testid={`card-supplier-offer-${offer.id}`}
                      >
                        <div className="min-w-0 flex-1">
                          <h3 className="truncate text-xs font-bold">{offer.materialName}</h3>
                          <p className="mt-1 text-[10px] text-muted-foreground">
                            {offer.category} ·{" "}
                            {isSpecialOffer && linkedProduct?.price != null ? (
                              <span className="me-1 line-through">
                                {new Intl.NumberFormat(locale).format(linkedProduct.price)} دج
                              </span>
                            ) : null}
                            <span className={isSpecialOffer ? "font-extrabold text-primary" : ""}>
                              {new Intl.NumberFormat(locale).format(Number(offer.unitPrice))} دج
                            </span>{" "}
                            / {offer.unit} · المتاح {offer.quantity}
                            {isSpecialOffer ? (
                              <span className="ms-1 rounded-full bg-primary/10 px-1.5 py-0.5 font-bold text-primary">
                                عرض خاص
                              </span>
                            ) : null}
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
                    );
                  })}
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
            <div className="mt-2 flex items-center gap-2 rounded-xl border border-border bg-card px-3">
              <Search className="size-4 shrink-0 text-muted-foreground" />
              <Input
                value={productSearch}
                onChange={(event) => setProductSearch(event.target.value)}
                placeholder="ابحث عن مادة أو فئة"
                aria-label="ابحث في مواد المورد"
                data-testid="input-public-supplier-product-search"
                className="h-10 min-w-0 flex-1 border-0 bg-transparent px-0 text-xs shadow-none outline-none focus-visible:ring-0"
              />
            </div>
            {searchedProducts.length ? (
              <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {searchedProducts.map((product) => {
                  const offer = offers.find((item) => item.productId === product.id);
                  const specialPrice =
                    !product.priceHidden &&
                    product.specialOfferPrice != null &&
                    product.price != null &&
                    product.specialOfferPrice < product.price
                      ? product.specialOfferPrice
                      : undefined;
                  const price =
                    product.price !== undefined && !product.priceHidden
                      ? `${new Intl.NumberFormat(locale).format(specialPrice ?? product.price)} دج${product.priceUnit ? ` / ${product.priceUnit}` : ""}`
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
                        {typeof product.quantity === "number" ? (
                          <p className="mt-1 text-[9px] text-muted-foreground">
                            المتاح في المخزون:{" "}
                            {new Intl.NumberFormat(locale).format(product.quantity)}
                            {product.priceUnit ? ` ${product.priceUnit}` : ""}
                          </p>
                        ) : null}
                        {specialPrice !== undefined ? (
                          <div className="mt-1 flex items-center justify-between text-[9px]">
                            <span className="text-muted-foreground line-through">
                              {new Intl.NumberFormat(locale).format(product.price!)} دج
                            </span>
                            <span className="rounded-full bg-primary/10 px-2 py-1 font-bold text-primary">
                              عرض خاص
                            </span>
                          </div>
                        ) : null}
                        {product.description ? (
                          <p className="mt-2 line-clamp-2 text-[10px] leading-relaxed text-secondary-foreground">
                            {product.description}
                          </p>
                        ) : null}
                        {product.details ? (
                          <p className="mt-1 line-clamp-2 text-[10px] leading-relaxed text-muted-foreground">
                            {product.details}
                          </p>
                        ) : null}
                        {ownProfile && offer ? (
                          <Link
                            to="/suppliers/$supplierId/manage"
                            params={{ supplierId }}
                            search={{ tab: "invoices", productId: product.id }}
                            data-testid={`link-add-product-to-invoice-${product.id}`}
                            className="mt-3 flex items-center justify-center gap-1.5 rounded-lg bg-primary py-2 text-center text-[10px] font-bold text-primary-foreground"
                          >
                            <ShoppingCart className="size-3.5" />
                            أضف إلى الفاتورة
                          </Link>
                        ) : profession === "workshopOwner" &&
                          offer &&
                          Number(offer.quantity) > 0 ? (
                          <button
                            type="button"
                            onClick={() => void placeOrder(offer.id, 1, product.name ?? "")}
                            data-testid={`button-order-supplier-product-${product.id}`}
                            className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg bg-foreground py-2 text-center text-[10px] font-bold text-background"
                          >
                            <ShoppingCart className="size-3.5" />
                            اطلب المادة
                          </button>
                        ) : telephone ? (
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
                <p className="mt-2 text-sm font-bold">
                  {products.length ? "لا توجد مواد مطابقة للبحث" : "لا توجد منتجات منشورة بعد"}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  ستظهر المواد المتاحة هنا عند إضافتها إلى المتجر.
                </p>
              </div>
            )}
          </section>
        ) : visibleTab === "posts" ? (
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
        ) : visibleTab === "tools" && ownProfile ? (
          <section className="mt-4 space-y-3" data-testid="section-supplier-tools">
            {ownProfile ? (
              <>
                <Link
                  to="/suppliers/$supplierId/manage"
                  params={{ supplierId }}
                  search={{ tab: "posts" }}
                  data-testid="link-supplier-tools-publish"
                  className="flex min-h-14 items-center gap-3 rounded-2xl bg-primary px-4 text-sm font-extrabold text-primary-foreground"
                >
                  <PackageCheck className="size-4" /> إدارة المنتجات والعروض
                </Link>
                <ProfileEditor />
              </>
            ) : (
              <div className="rounded-2xl border border-border bg-card p-4">
                <h2 className="text-sm font-extrabold">التوريد والتواصل</h2>
                <p className="mt-2 text-xs leading-5 text-muted-foreground">
                  {deliveryDetails ||
                    (deliveryAvailable
                      ? "التوصيل متاح. تواصل مع المورد لترتيب الطلب."
                      : "تواصل مع المورد لمعرفة خيارات التوريد.")}
                </p>
                {telephone ? (
                  <a
                    href={telephone}
                    data-testid="link-supplier-tools-contact"
                    className="mt-3 flex items-center justify-center gap-2 rounded-xl bg-foreground py-3 text-xs font-bold text-background"
                  >
                    <MessageCircle className="size-4" />
                    اتصل بالمورد
                  </a>
                ) : null}
              </div>
            )}
          </section>
        ) : (
          <section className="mt-4 space-y-3" data-testid="section-supplier-relationships">
            {publicState?.reviews?.length ? (
              <section
                className="space-y-2 rounded-2xl border border-border bg-card p-4"
                data-testid="section-supplier-reviews"
              >
                <h2 className="text-sm font-extrabold">التقييمات والآراء</h2>
                {publicState.reviews.map((review) => (
                  <article key={review.id} className="rounded-xl bg-surface p-3">
                    <p className="text-xs font-bold">التقييم: {review.rating} من 5</p>
                    {review.comment ? (
                      <p className="mt-1 text-xs leading-5 text-secondary-foreground">
                        {review.comment}
                      </p>
                    ) : null}
                  </article>
                ))}
              </section>
            ) : (
              <div
                className="rounded-2xl border border-dashed border-border bg-card px-4 py-5 text-center"
                data-testid="empty-supplier-reviews"
              >
                <p className="text-xs font-semibold text-muted-foreground">
                  لا توجد تقييمات منشورة لهذا المورد بعد.
                </p>
              </div>
            )}
            {(publicState?.linkedWorkshops ?? []).map((item) => (
              <article
                key={item.id}
                data-testid={`card-supplier-relationship-${item.id}`}
                className="flex items-center gap-3 rounded-2xl border border-border bg-card p-3"
              >
                <span className="flex size-10 items-center justify-center rounded-xl bg-surface">
                  <PackageCheck className="size-4" />
                </span>
                <div>
                  <p className="text-xs font-bold">{item.name}</p>
                  <p className="mt-1 text-[10px] text-muted-foreground">
                    {item.city || "ورشة مرتبطة"}
                  </p>
                </div>
              </article>
            ))}
            {!publicState?.linkedWorkshops?.length ? (
              <div
                className="rounded-2xl border border-dashed border-border bg-card px-5 py-8 text-center"
                data-testid="empty-supplier-relationships"
              >
                <p className="text-sm font-bold">لا توجد علاقات ظاهرة بعد</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  تظهر هنا الورشات المرتبطة بالمورّد.
                </p>
              </div>
            ) : null}
          </section>
        )}
      </main>

      <QworxBottomNav active="profile" />
    </div>
  );
}
