import { Link, useNavigate } from "@tanstack/react-router";
import { useRequestUploadUrl } from "@workspace/api-client-react";
import {
  ArrowRight,
  BriefcaseBusiness,
  Building2,
  Boxes,
  MessageCircle,
  PackageCheck,
  UsersRound,
  Wrench,
  Store,
  Image as ImageIcon,
  Trash2,
  Plus,
  Truck,
} from "lucide-react";
import { useState } from "react";

import { FeedComposer } from "@/components/ProfessionalFeed";
import { ArtisanProfessionalProfile } from "@/components/ArtisanProfessionalProfile";
import {
  ProfileHero,
  ProfileTabs,
  roleLabels,
  ToolsPanel,
  type ProfileTabKey,
} from "@/components/ProfessionalProfileParts";
import { ConnectedPostCard } from "@/components/QworxPostCard";
import { profileImageUrl } from "@/components/ProfileEditor";
import { QworxBottomNav } from "@/components/QworxBottomNav";
import { TransporterPrivateTools } from "@/components/TransporterPrivateTools";
import { useI18n } from "@/lib/i18n";
import { useQworxState, type QworxProfile, type QworxProfileWork } from "@/lib/qworx";

type GalleryItem = { id: string; title: string; category: string; image: string };
const galleryKey = "qworx.workshop.profile.works.v1";
const transportDirectionLabels: Record<string, string> = {
  east: "شرق",
  west: "غرب",
  north: "شمال",
  south: "جنوب",
};
const defaultGallery: GalleryItem[] = [];
const publicCatalogRoles = new Set(["workshopOwner", "sewing", "showroom"]);

function readGallery(): GalleryItem[] {
  try {
    const saved = localStorage.getItem(galleryKey);
    return saved ? (JSON.parse(saved) as GalleryItem[]) : defaultGallery;
  } catch {
    return defaultGallery;
  }
}

export function ProfessionalProfileSystem({
  profileId,
  authorRole,
  publicView = false,
}: {
  profileId?: string;
  authorRole?: string;
  publicView?: boolean;
}) {
  const { dir } = useI18n();
  const { state, action, isLoading, isError, refetch } = useQworxState(
    profileId,
    authorRole ? { authorRole } : undefined,
  );
  const navigate = useNavigate();
  const [tab, setTab] = useState<ProfileTabKey>("posts");
  const [gallery, setGallery] = useState<GalleryItem[]>(() =>
    typeof window === "undefined" ? defaultGallery : readGallery(),
  );
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [galleryTitle, setGalleryTitle] = useState("");
  const [galleryCategory, setGalleryCategory] = useState("");
  const [galleryFile, setGalleryFile] = useState<File | null>(null);
  const [galleryError, setGalleryError] = useState("");
  const [publicTitle, setPublicTitle] = useState("");
  const [publicCategory, setPublicCategory] = useState("");
  const [publicDescription, setPublicDescription] = useState("");
  const [publicDimensions, setPublicDimensions] = useState("");
  const [publicFabric, setPublicFabric] = useState("");
  const [publicColors, setPublicColors] = useState("");
  const [publicFile, setPublicFile] = useState<File | null>(null);
  const [publicError, setPublicError] = useState("");
  const [publicSaving, setPublicSaving] = useState(false);
  const upload = useRequestUploadUrl();
  const profile = state?.profile;
  const displayedTab = publicView && profile?.role !== "worker" && tab === "tools" ? "posts" : tab;
  const posts = (state?.posts ?? []).filter((post) => post.workerId === profile?.id);
  const own = !profileId || Boolean(state?.profile?.id && state.profile.id === profileId);
  const relations = state?.relations ?? [];

  const savePublicWorks = async (publicWorks: QworxProfileWork[]) => {
    if (!profile) return;
    await action.mutateAsync({
      data: {
        action: "editProfile",
        data: {
          name: profile.name,
          bio: profile.bio,
          city: profile.city,
          phone: profile.phone,
          avatarUrl: profile.avatarUrl,
          coverUrl: profile.coverUrl,
          specialties: profile.specialties ?? [],
          socialLinks: profile.socialLinks ?? {},
          profileDetails: { ...(profile.profileDetails ?? {}), publicWorks },
          ...(profile.role === "supplier"
            ? {
                storeName: profile.storeName,
                supplierCategory: profile.supplierCategory,
                supplierPaymentTerms: profile.supplierPaymentTerms,
                supplierDeliveryAvailable: profile.supplierDeliveryAvailable,
                supplierDeliveryDetails: profile.supplierDeliveryDetails,
              }
            : {}),
        },
      },
    });
  };

  const addPublicWork = async (
    title: string,
    category: string,
    file: File,
    details: {
      description: string;
      dimensions: string;
      suitableFabric: string;
      availableColors: string[];
    },
  ) => {
    if (!profile) return;
    const current = profile.profileDetails?.publicWorks ?? [];
    const { uploadURL, objectPath } = await upload.mutateAsync({
      data: { name: file.name, size: file.size, contentType: file.type },
    });
    const response = await fetch(uploadURL, {
      method: "PUT",
      headers: { "Content-Type": file.type },
      body: file,
    });
    if (!response.ok) throw new Error("تعذر رفع الملف.");
    const work: QworxProfileWork = {
      id: globalThis.crypto.randomUUID(),
      title: title.trim(),
      category: category.trim(),
      mediaUrl: objectPath,
      createdAt: new Date().toISOString(),
      ...details,
    };
    await savePublicWorks([work, ...current]);
  };

  const removePublicWork = async (id: string) => {
    const current = profile?.profileDetails?.publicWorks ?? [];
    await savePublicWorks(current.filter((work) => work.id !== id));
  };

  if (isLoading && !profile)
    return (
      <main dir={dir} className="mx-auto min-h-[70dvh] max-w-2xl space-y-3 p-5">
        <div className="h-44 animate-pulse rounded-3xl bg-surface" />
        <div className="h-24 animate-pulse rounded-3xl bg-surface" />
        <div className="h-48 animate-pulse rounded-3xl bg-surface" />
      </main>
    );
  if (isError || !profile)
    return (
      <main
        dir={dir}
        className="mx-auto flex min-h-[70dvh] max-w-md flex-col items-center justify-center p-6 text-center"
      >
        <p role="alert" className="text-sm font-bold">
          تعذر تحميل الملف الشخصي.
        </p>
        <button
          type="button"
          data-testid="button-profile-retry"
          onClick={() => void refetch()}
          className="mt-4 rounded-xl bg-foreground px-4 py-3 text-xs font-bold text-background"
        >
          حاول مجدداً
        </button>
        <Link to="/" className="mt-3 text-xs font-bold text-primary">
          العودة للرئيسية
        </Link>
      </main>
    );

  if (profile.role === "worker") {
    return (
      <ArtisanProfessionalProfile
        profile={profile}
        profileState={state}
        own={own}
        publicView={publicView}
      />
    );
  }

  const supplierProducts = (state.supplierProducts ?? []).filter(
    (item) => item.supplierId === profile.id,
  );
  const works = profile.role === "supplier" ? supplierProducts : [];
  return (
    <div dir={dir} className="min-h-[100dvh] bg-background pb-24">
      <main className="mx-auto max-w-2xl space-y-4 px-4 pb-8 pt-3 sm:px-6">
        <ProfileHero
          profile={profile}
          editable={own && !publicView}
          {...(publicView ? { backTo: "/" as const } : {})}
        />
        {publicView && !own && profile.role === "transporter" ? (
          <Link
            to="/transporter/request"
            search={{ transporterId: profile.id }}
            data-testid="link-transporter-profile-book"
            className="flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-primary px-4 text-sm font-extrabold text-primary-foreground"
          >
            <Truck className="size-4" /> طلب رحلة من هذا الناقل
          </Link>
        ) : null}
        {publicView && !own && profile.role === "showroom" ? (
          <Link
            to="/messages"
            search={{ profileId: profile.id }}
            data-testid="link-showroom-profile-inquiry"
            className="flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-primary px-4 text-sm font-extrabold text-primary-foreground"
          >
            <MessageCircle className="size-4" /> شراء / استفسار عبر المحادثة
          </Link>
        ) : null}
        {own && !publicView && profile.role === "workshopOwner" ? (
          <Link
            to="/management"
            data-testid="link-profile-workshop-dashboard"
            className="flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-primary px-4 text-sm font-extrabold text-primary-foreground"
          >
            <Wrench className="size-4" />
            إدارة الورشة
          </Link>
        ) : null}
        {own && !publicView && profile.role === "sewing" ? (
          <Link
            to="/sewing"
            search={{ tab: "orders" }}
            data-testid="link-profile-sewing-dashboard"
            className="flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-primary px-4 text-sm font-extrabold text-primary-foreground"
          >
            <Wrench className="size-4" />
            إدارة ورشة الخياطة
          </Link>
        ) : null}
        <ProfileTabs
          active={displayedTab}
          onChange={setTab}
          role={profile.role}
          publicView={publicView}
        />
        {displayedTab === "posts" ? (
          <section className="space-y-4" data-testid="section-profile-posts">
            {own && !publicView ? <FeedComposer /> : null}
            {posts.length ? (
              posts.map((post) => <ConnectedPostCard key={post.id} post={post} />)
            ) : (
              <div className="rounded-2xl border border-dashed border-border bg-card px-5 py-9 text-center">
                <MessageCircle className="mx-auto size-6 text-muted-foreground" />
                <p className="mt-2 text-sm font-bold">لا توجد منشورات بعد.</p>
              </div>
            )}
          </section>
        ) : null}
        {displayedTab === "works" ? (
          <section data-testid="section-profile-works" className="space-y-3">
            {profile.role === "sewing" ? (
              <section
                className="space-y-3 rounded-2xl border border-border bg-card p-4"
                data-testid="section-sewing-size-catalog"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-extrabold">كتالوج مقاسات الخياطة</h2>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      مقاسات الموديلات وطول القماش ومرحلة التبناج.
                    </p>
                  </div>
                  {own && !publicView ? (
                    <Link
                      to="/sewing"
                      search={{ tab: "models" }}
                      className="shrink-0 rounded-lg bg-primary px-3 py-2 text-[10px] font-bold text-primary-foreground"
                    >
                      إدارة الكتالوج
                    </Link>
                  ) : null}
                </div>
                {(state.sewingModels ?? []).length ? (
                  <div className="space-y-2">
                    {(state.sewingModels ?? []).slice(0, 8).map((model) => (
                      <div
                        key={model.id}
                        className="flex items-center justify-between gap-2 rounded-xl bg-surface px-3 py-2.5"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold">{model.name}</p>
                          <p className="mt-1 truncate text-[10px] text-muted-foreground">
                            {[
                              model.shape,
                              model.dimensions,
                              `${model.fabricLengthMeters} م قماش`,
                              model.requiresPadding ? "يتطلب تبناج" : "بدون تبناج",
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="rounded-xl border border-dashed border-border px-4 py-6 text-center">
                    <p className="text-xs font-bold">الكتالوج فارغ حالياً.</p>
                    {own && !publicView ? (
                      <Link
                        to="/sewing"
                        search={{ tab: "models" }}
                        className="mt-2 inline-flex text-xs font-bold text-primary"
                      >
                        إضافة مقاس موديل
                      </Link>
                    ) : null}
                  </div>
                )}
              </section>
            ) : null}
            {publicCatalogRoles.has(profile.role) ? (
              <section
                className="space-y-3 rounded-2xl border border-border bg-card p-4"
                data-testid="section-profile-public-works"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-extrabold">كتالوج الأعمال العامة</h2>
                    <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
                      اختر بعناية ما يظهر للعملاء. هذا الكتالوج منفصل عن معرضك الخاص.
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-primary/10 px-2.5 py-1 text-[10px] font-bold text-primary">
                    {profile.profileDetails?.publicWorks?.length ?? 0} أعمال
                  </span>
                </div>
                {own && !publicView ? (
                  <form
                    className="space-y-2 rounded-xl bg-surface p-3"
                    data-testid="form-profile-public-work"
                    onSubmit={(event) => {
                      event.preventDefault();
                      if (!publicTitle.trim() || !publicCategory.trim() || !publicFile) return;
                      if (!publicFile.type.startsWith("image/") || publicFile.size > 5_000_000) {
                        setPublicError("اختر صورة لا يتجاوز حجمها 5 ميغابايت.");
                        return;
                      }
                      setPublicSaving(true);
                      setPublicError("");
                      void addPublicWork(publicTitle, publicCategory, publicFile, {
                        description: publicDescription.trim(),
                        dimensions: publicDimensions.trim(),
                        suitableFabric: publicFabric.trim(),
                        availableColors: publicColors
                          .split(/[،,]/)
                          .map((color) => color.trim())
                          .filter(Boolean)
                          .slice(0, 20),
                      })
                        .then(() => {
                          setPublicTitle("");
                          setPublicCategory("");
                          setPublicDescription("");
                          setPublicDimensions("");
                          setPublicFabric("");
                          setPublicColors("");
                          setPublicFile(null);
                          const input = document.querySelector<HTMLInputElement>(
                            '[data-testid="input-profile-public-work-image"]',
                          );
                          if (input) input.value = "";
                        })
                        .catch(() =>
                          setPublicError("تعذر نشر العمل. تحقق من الاتصال وحاول مجدداً."),
                        )
                        .finally(() => setPublicSaving(false));
                    }}
                  >
                    <div className="grid gap-2 sm:grid-cols-2">
                      <input
                        value={publicTitle}
                        onChange={(event) => setPublicTitle(event.target.value)}
                        required
                        maxLength={100}
                        placeholder="اسم العمل"
                        data-testid="input-profile-public-work-title"
                        className="h-11 min-w-0 rounded-xl border border-border bg-background px-3 text-xs"
                      />
                      <input
                        value={publicCategory}
                        onChange={(event) => setPublicCategory(event.target.value)}
                        required
                        maxLength={80}
                        placeholder="الفئة أو التخصص"
                        data-testid="input-profile-public-work-category"
                        className="h-11 min-w-0 rounded-xl border border-border bg-background px-3 text-xs"
                      />
                    </div>
                    <textarea
                      value={publicDescription}
                      onChange={(event) => setPublicDescription(event.target.value)}
                      maxLength={500}
                      placeholder="وصف مختصر أو تفاصيل الموديل"
                      data-testid="input-profile-public-work-description"
                      className="min-h-20 w-full rounded-xl border border-border bg-background px-3 py-2.5 text-xs"
                    />
                    <div className="grid gap-2 sm:grid-cols-2">
                      <input
                        value={publicDimensions}
                        onChange={(event) => setPublicDimensions(event.target.value)}
                        maxLength={120}
                        placeholder="المقاسات"
                        data-testid="input-profile-public-work-dimensions"
                        className="h-11 min-w-0 rounded-xl border border-border bg-background px-3 text-xs"
                      />
                      <input
                        value={publicFabric}
                        onChange={(event) => setPublicFabric(event.target.value)}
                        maxLength={120}
                        placeholder="القماش المناسب"
                        data-testid="input-profile-public-work-fabric"
                        className="h-11 min-w-0 rounded-xl border border-border bg-background px-3 text-xs"
                      />
                    </div>
                    <input
                      value={publicColors}
                      onChange={(event) => setPublicColors(event.target.value)}
                      maxLength={300}
                      placeholder="الألوان المتوفرة، مفصولة بفاصلة"
                      data-testid="input-profile-public-work-colors"
                      className="h-11 w-full rounded-xl border border-border bg-background px-3 text-xs"
                    />
                    <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-dashed border-border bg-background px-3 text-xs text-muted-foreground">
                      <ImageIcon className="size-4 shrink-0 text-primary" />
                      <span className="min-w-0 flex-1 truncate">
                        {publicFile?.name ?? "اختر صورة العمل — حتى 5 ميغابايت"}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        required
                        data-testid="input-profile-public-work-image"
                        className="sr-only"
                        onChange={(event) => setPublicFile(event.currentTarget.files?.[0] ?? null)}
                      />
                    </label>
                    {publicError ? (
                      <p role="alert" className="text-xs text-destructive">
                        {publicError}
                      </p>
                    ) : null}
                    <button
                      type="submit"
                      disabled={publicSaving || upload.isPending || action.isPending}
                      data-testid="button-save-profile-public-work"
                      className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 text-xs font-bold text-primary-foreground disabled:opacity-50"
                    >
                      <Plus className="size-4" />
                      {publicSaving || upload.isPending || action.isPending
                        ? "جارٍ الحفظ…"
                        : "أضف إلى الكتالوج العام"}
                    </button>
                  </form>
                ) : null}
                {profile.profileDetails?.publicWorks?.length ? (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {profile.profileDetails.publicWorks.map((work) => (
                      <article
                        key={work.id}
                        className="overflow-hidden rounded-xl border border-border bg-background"
                        data-testid={`card-profile-public-work-${work.id}`}
                      >
                        <img
                          src={profileImageUrl(work.mediaUrl)}
                          alt={work.title}
                          loading="lazy"
                          className="aspect-square w-full object-cover"
                        />
                        <div className="flex items-start gap-2 p-3">
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-bold">{work.title}</p>
                            <p className="mt-1 truncate text-[10px] text-muted-foreground">
                              {work.category}
                            </p>
                            {work.description ? (
                              <p className="mt-2 line-clamp-2 text-[10px] leading-4 text-secondary-foreground">
                                {work.description}
                              </p>
                            ) : null}
                            {work.dimensions ||
                            work.suitableFabric ||
                            work.availableColors?.length ? (
                              <dl className="mt-2 space-y-1 rounded-lg bg-surface p-2 text-[9px]">
                                {work.dimensions ? (
                                  <div className="flex gap-1">
                                    <dt className="font-semibold text-muted-foreground">المقاس:</dt>
                                    <dd>{work.dimensions}</dd>
                                  </div>
                                ) : null}
                                {work.suitableFabric ? (
                                  <div className="flex gap-1">
                                    <dt className="font-semibold text-muted-foreground">القماش:</dt>
                                    <dd>{work.suitableFabric}</dd>
                                  </div>
                                ) : null}
                                {work.availableColors?.length ? (
                                  <div className="flex gap-1">
                                    <dt className="font-semibold text-muted-foreground">
                                      الألوان:
                                    </dt>
                                    <dd>{work.availableColors.join("، ")}</dd>
                                  </div>
                                ) : null}
                              </dl>
                            ) : null}
                          </div>
                          {own && !publicView ? (
                            <button
                              type="button"
                              aria-label={`إزالة ${work.title} من الكتالوج العام`}
                              title="إزالة من الكتالوج العام"
                              disabled={action.isPending}
                              onClick={() => {
                                void removePublicWork(work.id).catch(() =>
                                  setPublicError("تعذر إزالة العمل. حاول مجدداً."),
                                );
                              }}
                              data-testid={`button-remove-profile-public-work-${work.id}`}
                              className="flex size-8 shrink-0 items-center justify-center rounded-lg text-destructive hover:bg-destructive/10 disabled:opacity-50"
                            >
                              <Trash2 className="size-4" />
                            </button>
                          ) : null}
                        </div>
                      </article>
                    ))}
                  </div>
                ) : (
                  <div className="rounded-xl border border-dashed border-border px-4 py-7 text-center">
                    <ImageIcon className="mx-auto size-6 text-muted-foreground" />
                    <p className="mt-2 text-xs font-bold">الكتالوج العام فارغ حالياً</p>
                    <p className="mt-1 text-[10px] text-muted-foreground">
                      لن يظهر أي عمل خاص هنا إلا بعد إضافته صراحةً.
                    </p>
                  </div>
                )}
              </section>
            ) : null}
            {profile.role === "supplier" ? (
              works.length ? (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {works.map((item) => (
                    <article
                      key={item.id}
                      className="overflow-hidden rounded-2xl border border-border bg-card"
                      data-testid={`card-profile-product-${item.id}`}
                    >
                      <img
                        src={profileImageUrl(item.mediaUrl)}
                        alt={item.name}
                        className="aspect-[4/3] w-full object-cover"
                      />
                      <div className="p-3">
                        <p className="truncate text-xs font-bold">{item.name}</p>
                        <p className="mt-1 text-[10px] text-muted-foreground">{item.category}</p>
                        {item.description || item.details ? (
                          <p className="mt-2 line-clamp-3 text-[10px] leading-4 text-secondary-foreground">
                            {[item.description, item.details].filter(Boolean).join(" · ")}
                          </p>
                        ) : null}
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="rounded-2xl border border-dashed border-border bg-card p-7 text-center">
                  <Boxes className="mx-auto size-6 text-muted-foreground" />
                  <p className="mt-2 text-xs font-bold">لا توجد مواد منشورة بعد.</p>
                </div>
              )
            ) : profile.role === "worker" ? (
              <div className="space-y-3">
                <div className="flex items-end justify-between">
                  <div>
                    <h2 className="text-sm font-extrabold">ملف الأعمال</h2>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      أعمالك المنشورة وتخصصاتك.
                    </p>
                  </div>
                  <Link
                    to="/artisan/work"
                    data-testid="link-profile-work-market"
                    className="text-[11px] font-bold text-primary"
                  >
                    سوق العمل
                  </Link>
                </div>
                {posts.filter((post) => post.mediaUrl).length ? (
                  <div className="grid grid-cols-2 gap-3">
                    {posts
                      .filter((post) => post.mediaUrl)
                      .map((post) => (
                        <article
                          key={post.id}
                          data-testid={`card-profile-artisan-work-${post.id}`}
                          className="overflow-hidden rounded-2xl border border-border bg-card"
                        >
                          <img
                            src={post.mediaUrl ?? ""}
                            alt=""
                            className="aspect-square w-full object-cover"
                          />
                          <p className="line-clamp-2 p-3 text-xs font-bold">{post.caption}</p>
                        </article>
                      ))}
                  </div>
                ) : (
                  <div className="rounded-2xl border border-dashed border-border bg-card p-5 text-center">
                    <p className="text-xs font-bold">أضف أعمالك من صفحة أعمالي.</p>
                    <Link
                      to="/artisan/work"
                      data-testid="link-profile-add-artisan-work"
                      className="mt-2 inline-flex text-xs font-bold text-primary"
                    >
                      فتح ملف الأعمال
                    </Link>
                  </div>
                )}
              </div>
            ) : profile.role === "workshopOwner" && !publicView ? (
              <div className="space-y-3">
                <div className="flex items-end justify-between">
                  <div>
                    <h2 className="text-sm font-extrabold">معرض الورشة الخاص</h2>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      مساحة خاصة بك؛ لا تظهر هذه الأعمال للعملاء تلقائياً.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setGalleryOpen((open) => !open);
                      setGalleryError("");
                    }}
                    data-testid="button-profile-add-gallery-work"
                    className="rounded-xl bg-foreground px-3 py-2 text-[11px] font-bold text-background"
                  >
                    أضف عملاً
                  </button>
                </div>
                {galleryOpen ? (
                  <form
                    className="space-y-2 rounded-2xl border border-border bg-card p-4"
                    data-testid="form-profile-gallery"
                    onSubmit={(event) => {
                      event.preventDefault();
                      if (!galleryTitle.trim() || !galleryCategory.trim() || !galleryFile) return;
                      if (!galleryFile.type.startsWith("image/") || galleryFile.size > 5_000_000) {
                        setGalleryError("اختر صورة لا يتجاوز حجمها 5 ميغابايت.");
                        return;
                      }
                      void (async () => {
                        setGalleryError("");
                        try {
                          const { uploadURL, objectPath } = await upload.mutateAsync({
                            data: {
                              name: galleryFile.name,
                              size: galleryFile.size,
                              contentType: galleryFile.type,
                            },
                          });
                          const response = await fetch(uploadURL, {
                            method: "PUT",
                            headers: { "Content-Type": galleryFile.type },
                            body: galleryFile,
                          });
                          if (!response.ok) throw new Error("upload failed");
                          const next = [
                            {
                              id: `work-${Date.now()}`,
                              title: galleryTitle.trim(),
                              category: galleryCategory.trim(),
                              image: objectPath,
                            },
                            ...gallery,
                          ];
                          localStorage.setItem(galleryKey, JSON.stringify(next));
                          setGallery(next);
                          setGalleryTitle("");
                          setGalleryCategory("");
                          setGalleryFile(null);
                          setGalleryOpen(false);
                        } catch {
                          setGalleryError("تعذر حفظ العمل. حاول مجدداً.");
                        }
                      })();
                    }}
                  >
                    <input
                      value={galleryTitle}
                      onChange={(event) => setGalleryTitle(event.target.value)}
                      required
                      maxLength={100}
                      placeholder="اسم العمل"
                      data-testid="input-profile-gallery-title"
                      className="h-11 w-full rounded-xl border border-border bg-background px-3 text-xs"
                    />
                    <input
                      value={galleryCategory}
                      onChange={(event) => setGalleryCategory(event.target.value)}
                      required
                      maxLength={80}
                      placeholder="الفئة"
                      data-testid="input-profile-gallery-category"
                      className="h-11 w-full rounded-xl border border-border bg-background px-3 text-xs"
                    />
                    <input
                      type="file"
                      accept="image/*"
                      required
                      data-testid="input-profile-gallery-image"
                      onChange={(event) => setGalleryFile(event.currentTarget.files?.[0] ?? null)}
                      className="block w-full text-xs file:me-3 file:rounded-lg file:border-0 file:bg-surface file:px-3 file:py-2"
                    />
                    {galleryError ? (
                      <p role="alert" className="text-xs text-destructive">
                        {galleryError}
                      </p>
                    ) : null}
                    <button
                      type="submit"
                      disabled={upload.isPending}
                      data-testid="button-save-profile-gallery-work"
                      className="w-full rounded-xl bg-primary py-3 text-xs font-bold text-primary-foreground disabled:opacity-50"
                    >
                      {upload.isPending ? "جارٍ الرفع…" : "حفظ في المعرض"}
                    </button>
                  </form>
                ) : null}
                {gallery.length ? (
                  <div className="grid grid-cols-2 gap-3">
                    {gallery.map((work) => (
                      <article
                        key={work.id}
                        data-testid={`card-profile-gallery-${work.id}`}
                        className="overflow-hidden rounded-2xl border border-border bg-card"
                      >
                        <img
                          src={profileImageUrl(work.image)}
                          alt={work.title}
                          className="aspect-square w-full object-cover"
                        />
                        <div className="flex items-start gap-2 p-3">
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-bold">{work.title}</p>
                            <p className="mt-1 text-[10px] text-muted-foreground">
                              {work.category}
                            </p>
                          </div>
                          {own &&
                          !publicView &&
                          work.image.startsWith("/objects/") &&
                          !(profile.profileDetails?.publicWorks ?? []).some(
                            (item) => item.mediaUrl === work.image,
                          ) ? (
                            <button
                              type="button"
                              onClick={() => {
                                setPublicError("");
                                const curated: QworxProfileWork = {
                                  id: globalThis.crypto.randomUUID(),
                                  title: work.title,
                                  category: work.category,
                                  mediaUrl: work.image,
                                  createdAt: new Date().toISOString(),
                                };
                                void savePublicWorks([
                                  curated,
                                  ...(profile.profileDetails?.publicWorks ?? []),
                                ]).catch(() =>
                                  setPublicError("تعذر إضافة العمل إلى الكتالوج العام."),
                                );
                              }}
                              data-testid={`button-publish-profile-gallery-${work.id}`}
                              className="shrink-0 rounded-lg border border-border px-2 py-1.5 text-[9px] font-bold text-primary"
                            >
                              إضافة للعامة
                            </button>
                          ) : null}
                        </div>
                      </article>
                    ))}
                  </div>
                ) : (
                  <div className="rounded-2xl border border-dashed border-border bg-card px-5 py-8 text-center">
                    <p className="text-xs font-bold">لا توجد أعمال محفوظة بعد.</p>
                  </div>
                )}
              </div>
            ) : profile.role === "transporter" ? (
              <div
                className="rounded-2xl border border-border bg-card p-4"
                data-testid="section-profile-transporter-public-details"
              >
                <h2 className="text-sm font-extrabold">معلومات النقل والرحلات</h2>
                <dl className="mt-3 grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <dt className="text-muted-foreground">نوع المركبة</dt>
                    <dd className="mt-1 font-bold">
                      {String(profile.profileDetails?.vehicleType || "غير محدد")}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">سعة التحميل</dt>
                    <dd className="mt-1 font-bold">
                      {String(profile.profileDetails?.loadCapacity || "غير محددة")}
                    </dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-muted-foreground">خطوط السير المعتادة</dt>
                    <dd className="mt-1 font-bold">
                      {Array.isArray(profile.profileDetails?.regularRoutes)
                        ? profile.profileDetails.regularRoutes.join("، ")
                        : "تواصل لتحديد المسار"}
                    </dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-muted-foreground">الولايات المغطاة</dt>
                    <dd className="mt-1 font-bold">
                      {profile.profileDetails?.coverageWilayas?.join("، ") || "تحدد حسب الطلب"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">الخدمات</dt>
                    <dd className="mt-1 font-bold">
                      {(profile.profileDetails?.transportServices ?? [])
                        .map((service) => (service === "daily" ? "بضائع يومية" : "أرائك أسبوعية"))
                        .join("، ") || "حسب الاتفاق"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">الاتجاهات</dt>
                    <dd className="mt-1 font-bold">
                      {(profile.profileDetails?.transportDirections ?? [])
                        .map((direction) => transportDirectionLabels[direction] ?? direction)
                        .join("، ") || "حسب المسار"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">أيام العمل</dt>
                    <dd className="mt-1 font-bold">
                      {profile.profileDetails?.transportDays?.join("، ") || "حسب التوفر"}
                    </dd>
                  </div>
                </dl>
              </div>
            ) : profile.role === "showroom" ? (
              <section
                className="space-y-3 rounded-2xl border border-border bg-card p-4"
                data-testid="section-showroom-public-catalog"
              >
                <div>
                  <h2 className="text-sm font-extrabold">كتالوج المعروض</h2>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    {profile.profileDetails?.showroomCategories?.join("، ") ||
                      "الموديلات والقطع المتوفرة في المعرض"}
                  </p>
                </div>
                {state.showroomInventory?.length ? (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {state.showroomInventory.map((item) => (
                      <article
                        key={item.id}
                        className="overflow-hidden rounded-xl border border-border bg-background"
                        data-testid={`card-showroom-public-item-${item.id}`}
                      >
                        {item.mediaUrl ? (
                          <img
                            src={profileImageUrl(item.mediaUrl)}
                            alt={item.name}
                            loading="lazy"
                            className="aspect-square w-full object-cover"
                          />
                        ) : (
                          <div className="flex aspect-square items-center justify-center bg-surface">
                            <Store className="size-8 text-primary/70" />
                          </div>
                        )}
                        <div className="space-y-2 p-3">
                          <h3 className="truncate text-xs font-bold">{item.name}</h3>
                          {item.model ? (
                            <p className="truncate text-[10px] text-muted-foreground">
                              الموديل: {item.model}
                            </p>
                          ) : null}
                          {item.suitableFabric ? (
                            <p className="truncate text-[10px] text-muted-foreground">
                              القماش المناسب: {item.suitableFabric}
                            </p>
                          ) : null}
                          {item.availableColors.length ? (
                            <p className="line-clamp-2 text-[10px] text-secondary-foreground">
                              الألوان: {item.availableColors.join("، ")}
                            </p>
                          ) : null}
                          <p className="text-[10px] font-semibold text-muted-foreground">
                            متوفر: {item.quantity} {item.unit}
                            {Number(item.salePrice) > 0
                              ? ` · ${new Intl.NumberFormat("ar-DZ-u-nu-latn").format(Number(item.salePrice))} دج`
                              : ""}
                          </p>
                          {publicView && !own ? (
                            <Link
                              to="/messages"
                              search={{ profileId: profile.id }}
                              data-testid={`link-showroom-item-inquiry-${item.id}`}
                              className="flex min-h-9 items-center justify-center gap-1 rounded-lg bg-foreground px-2 text-[10px] font-bold text-background"
                            >
                              <MessageCircle className="size-3.5" /> شراء / استفسار
                            </Link>
                          ) : null}
                        </div>
                      </article>
                    ))}
                  </div>
                ) : (
                  <div className="rounded-xl border border-dashed border-border p-6 text-center">
                    <Store className="mx-auto size-6 text-muted-foreground" />
                    <p className="mt-2 text-xs font-bold">لا توجد موديلات منشورة بعد.</p>
                  </div>
                )}
              </section>
            ) : (
              <div className="rounded-2xl border border-border bg-card p-4">
                <p className="text-sm font-extrabold">
                  {profile.role === "worker" ? "ملف الأعمال" : "الأعمال والخدمات"}
                </p>
                <p className="mt-2 text-xs text-muted-foreground">
                  {profile.specialties?.join(" · ") || "تواصل مباشرة لمعرفة الأعمال المتاحة."}
                </p>
                {profile.role === "worker" ? (
                  <Link
                    to="/artisan/work"
                    data-testid="link-profile-work-market"
                    className="mt-3 inline-flex items-center gap-2 rounded-xl bg-foreground px-4 py-3 text-xs font-bold text-background"
                  >
                    <BriefcaseBusiness className="size-4" />
                    أعمالي وسوق العمل
                  </Link>
                ) : null}
              </div>
            )}
          </section>
        ) : null}
        {!publicView && displayedTab === "tools" ? (
          <section className="space-y-4">
            {own && profile.role === "transporter" ? <TransporterPrivateTools /> : null}
            <ToolsPanel profile={profile} state={state} />
          </section>
        ) : null}
        {displayedTab === "relationships" ? (
          <section className="space-y-3" data-testid="section-profile-relationships">
            {publicView && !own ? (
              <Link
                to="/messages"
                search={{ profileId: profile.id }}
                data-testid="link-public-profile-contact"
                className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-foreground px-4 text-xs font-bold text-background"
              >
                <MessageCircle className="size-4" />
                طلب تواصل
              </Link>
            ) : null}
            {state.reviews?.length ? (
              <section
                className="space-y-2 rounded-2xl border border-border bg-card p-4"
                data-testid="section-public-profile-reviews"
              >
                <h2 className="text-sm font-extrabold">التقييمات والآراء</h2>
                {state.reviews.map((review) => (
                  <article
                    key={review.id}
                    className="rounded-xl bg-surface p-3"
                    data-testid={`card-profile-review-${review.id}`}
                  >
                    <p className="text-xs font-bold">التقييم: {review.rating} من 5</p>
                    {review.comment ? (
                      <p className="mt-1 text-xs leading-5 text-secondary-foreground">
                        {review.comment}
                      </p>
                    ) : null}
                    <p className="mt-1 text-[10px] text-muted-foreground">
                      {new Intl.DateTimeFormat("ar-DZ-u-nu-latn", {
                        dateStyle: "medium",
                        timeZone: "Africa/Algiers",
                      }).format(new Date(review.createdAt))}
                    </p>
                  </article>
                ))}
              </section>
            ) : publicView ? (
              <div
                className="rounded-2xl border border-dashed border-border bg-card px-4 py-5 text-center"
                data-testid="empty-public-profile-reviews"
              >
                <p className="text-xs font-semibold text-muted-foreground">
                  لا توجد تقييمات منشورة لهذا الحساب بعد.
                </p>
              </div>
            ) : null}
            {profile.role === "worker" && !publicView ? (
              <div className="grid grid-cols-2 gap-2">
                <Link
                  to="/artisan/connections"
                  data-testid="link-profile-connections"
                  className="flex min-h-14 items-center gap-2 rounded-2xl border border-border bg-card px-3 text-xs font-bold"
                >
                  <UsersRound className="size-4 text-primary" />
                  علاقاتي
                </Link>
                <Link
                  to="/artisan/specialty"
                  data-testid="link-profile-specialties"
                  className="flex min-h-14 items-center gap-2 rounded-2xl border border-border bg-card px-3 text-xs font-bold"
                >
                  <PackageCheck className="size-4 text-primary" />
                  تخصصاتي
                </Link>
              </div>
            ) : null}
            {relations.length ||
            state.followingProfiles?.length ||
            state.linkedWorkshops?.length ||
            state.linkedSuppliers?.length ? (
              relations.map((relation, index) => (
                <article
                  key={relation.profile?.id ?? relation.workshop?.id ?? index}
                  className="flex items-center gap-3 rounded-2xl border border-border bg-card p-3"
                >
                  {relation.profile?.avatarUrl ? (
                    <img
                      src={profileImageUrl(relation.profile.avatarUrl)}
                      alt=""
                      className="size-11 rounded-xl object-cover"
                    />
                  ) : (
                    <span className="flex size-11 items-center justify-center rounded-xl bg-primary/10">
                      <Building2 className="size-5 text-primary" />
                    </span>
                  )}
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold">
                      {relation.profile?.name ?? relation.workshop?.name ?? "ورشة مرتبطة"}
                    </p>
                    <p className="mt-1 text-[10px] text-muted-foreground">
                      {relation.profile?.city ?? "علاقة مهنية"}
                    </p>
                  </div>
                </article>
              ))
            ) : (
              <div className="rounded-2xl border border-dashed border-border bg-card p-7 text-center">
                <UsersRound className="mx-auto size-6 text-muted-foreground" />
                <p className="mt-2 text-xs font-bold">لا توجد علاقات مهنية ظاهرة بعد.</p>
              </div>
            )}
            {(state.followingProfiles ?? []).map((followed) => (
              <Link
                key={`follow-${followed.id}`}
                to="/profiles/$profileId"
                params={{ profileId: followed.id }}
                data-testid={`link-profile-followed-${followed.id}`}
                className="flex items-center gap-3 rounded-2xl border border-border bg-card p-3"
              >
                {followed.avatarUrl ? (
                  <img
                    src={profileImageUrl(followed.avatarUrl)}
                    alt=""
                    className="size-11 rounded-full object-cover"
                  />
                ) : (
                  <span className="flex size-11 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary">
                    {followed.name.slice(0, 1)}
                  </span>
                )}
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-bold">{followed.name}</span>
                  <span className="mt-1 block truncate text-[10px] text-muted-foreground">
                    {followed.city || roleLabels[followed.role] || "حساب تتابعه"}
                  </span>
                </span>
              </Link>
            ))}
            {(state.linkedWorkshops ?? []).map((workshop) => (
              <article key={workshop.id} className="rounded-2xl border border-border bg-card p-3">
                <p className="text-xs font-bold">{workshop.name}</p>
              </article>
            ))}
            {(state.linkedSuppliers ?? []).map((supplier) => (
              <article key={supplier.id} className="rounded-2xl border border-border bg-card p-3">
                <p className="text-xs font-bold">{supplier.name}</p>
                <p className="mt-1 text-[10px] text-muted-foreground">{supplier.city}</p>
              </article>
            ))}
            {(state.sewingPartners ?? []).map((partner) => (
              <article
                key={partner.workshopId}
                className="rounded-2xl border border-border bg-card p-3"
                data-testid={`card-profile-sewing-partner-${partner.workshopId}`}
              >
                <p className="text-xs font-bold">{partner.name}</p>
                <p className="mt-1 text-[10px] text-muted-foreground">
                  {partner.city || "ورشة مرتبطة"}
                </p>
              </article>
            ))}
          </section>
        ) : null}
        {own && !publicView ? (
          <section className="space-y-2 border-t border-border pt-4">
            {profile.role === "supplier" ? (
              <Link
                to="/suppliers/$supplierId"
                params={{ supplierId: profile.id }}
                data-testid="link-own-supplier-profile"
                className="flex min-h-12 items-center gap-3 rounded-2xl border border-border bg-card px-4 text-xs font-bold"
              >
                <Store className="size-4 text-primary" />
                الملف التجاري
              </Link>
            ) : null}
            <button
              type="button"
              onClick={() => void navigate({ to: "/" })}
              data-testid="button-profile-home"
              className="flex min-h-12 w-full items-center gap-3 rounded-2xl border border-border bg-card px-4 text-start text-xs font-bold"
            >
              <ArrowRight className="size-4 text-primary" />
              العودة للرئيسية
            </button>
          </section>
        ) : null}
      </main>
      <QworxBottomNav active="profile" />
    </div>
  );
}
