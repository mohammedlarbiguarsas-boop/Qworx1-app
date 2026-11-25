import { useClerk } from "@clerk/react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useRequestUploadUrl } from "@workspace/api-client-react";
import {
  ArrowRight,
  BriefcaseBusiness,
  Building2,
  Boxes,
  MessageCircle,
  PackageCheck,
  Settings,
  UsersRound,
  Wrench,
  LogOut,
  Store,
  Image as ImageIcon,
  Trash2,
  Plus,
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
import { LanguageSelector } from "@/components/LanguageSelector";
import { profileImageUrl } from "@/components/ProfileEditor";
import { QworxBottomNav } from "@/components/QworxBottomNav";
import { useI18n } from "@/lib/i18n";
import { useProfession } from "@/lib/profession";
import { useQworxState, type QworxProfile, type QworxProfileWork } from "@/lib/qworx";

type GalleryItem = { id: string; title: string; category: string; image: string };
const galleryKey = "qworx.workshop.profile.works.v1";
const defaultGallery: GalleryItem[] = [];
const publicCatalogRoles = new Set(["workshopOwner", "sewing", "wood", "metal", "showroom"]);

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
  const { clearProfession } = useProfession();
  const { signOut } = useClerk();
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
  const [publicFile, setPublicFile] = useState<File | null>(null);
  const [publicError, setPublicError] = useState("");
  const [publicSaving, setPublicSaving] = useState(false);
  const upload = useRequestUploadUrl();
  const profile = state?.profile;
  const posts = state?.posts ?? [];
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

  const addPublicWork = async (title: string, category: string, file: File) => {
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
            data-testid="link-profile-sewing-dashboard"
            className="flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-primary px-4 text-sm font-extrabold text-primary-foreground"
          >
            <Wrench className="size-4" />
            إدارة ورشة الخياطة
          </Link>
        ) : null}
        <ProfileTabs active={tab} onChange={setTab} role={profile.role} />
        {tab === "posts" ? (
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
        {tab === "works" ? (
          <section data-testid="section-profile-works" className="space-y-3">
            {profile.role === "sewing" ? (
              <section className="space-y-3 rounded-2xl border border-border bg-card p-4" data-testid="section-sewing-size-catalog">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-extrabold">كتالوج مقاسات الخياطة</h2>
                    <p className="mt-1 text-[11px] text-muted-foreground">مقاسات الموديلات وطول القماش ومرحلة التبناج.</p>
                  </div>
                  {own && !publicView ? (
                    <Link to="/sewing" className="shrink-0 rounded-lg bg-primary px-3 py-2 text-[10px] font-bold text-primary-foreground">
                      إدارة الكتالوج
                    </Link>
                  ) : null}
                </div>
                {(state.sewingModels ?? []).length ? (
                  <div className="space-y-2">
                    {(state.sewingModels ?? []).slice(0, 8).map((model) => (
                      <div key={model.id} className="flex items-center justify-between gap-2 rounded-xl bg-surface px-3 py-2.5">
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold">{model.name}</p>
                          <p className="mt-1 truncate text-[10px] text-muted-foreground">
                            {[model.shape, model.dimensions, `${model.fabricLengthMeters} م قماش`, model.requiresPadding ? "يتطلب تبناج" : "بدون تبناج"].filter(Boolean).join(" · ")}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="rounded-xl border border-dashed border-border px-4 py-6 text-center">
                    <p className="text-xs font-bold">الكتالوج فارغ حالياً.</p>
                    {own && !publicView ? <Link to="/sewing" className="mt-2 inline-flex text-xs font-bold text-primary">إضافة مقاس موديل</Link> : null}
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
                      void addPublicWork(publicTitle, publicCategory, publicFile)
                        .then(() => {
                          setPublicTitle("");
                          setPublicCategory("");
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
            ) : profile.role === "workshopOwner" ? (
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
            ) : profile.role === "showroom" ? (
              <div className="rounded-2xl border border-border bg-card p-4">
                <h2 className="text-sm font-extrabold">مجموعة المعرض</h2>
                <p className="mt-2 text-xs text-muted-foreground">
                  {profile.profileDetails?.showroomCategories?.join("، ") ||
                    "تواصل مع المعرض لمعرفة القطع المتاحة."}
                </p>
              </div>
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
        {tab === "tools" ? <ToolsPanel profile={profile} state={state} /> : null}
        {tab === "relationships" ? (
          <section className="space-y-3" data-testid="section-profile-relationships">
            {profile.role === "worker" ? (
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
          </section>
        ) : null}
        {own && !publicView ? (
          <section className="space-y-2 border-t border-border pt-4">
            <div className="rounded-2xl border border-border bg-card p-4">
              <p className="mb-3 text-xs font-extrabold">لغة التطبيق</p>
              <LanguageSelector />
            </div>
            <Link
              to="/onboarding"
              search={{ changeProfession: true }}
              data-testid="link-switch-profession"
              className="flex min-h-12 items-center gap-3 rounded-2xl border border-border bg-card px-4 text-xs font-bold"
            >
              <UsersRound className="size-4 text-primary" />
              تغيير المهنة
            </Link>
            <Link
              to="/settings"
              data-testid="link-profile-settings"
              className="flex min-h-12 items-center gap-3 rounded-2xl border border-border bg-card px-4 text-xs font-bold"
            >
              <Settings className="size-4 text-primary" />
              الإعدادات
            </Link>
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
            <button
              type="button"
              onClick={() => void signOut({ redirectUrl: "/onboarding" }).then(clearProfession)}
              data-testid="button-profile-logout"
              className="flex min-h-12 w-full items-center gap-3 rounded-2xl border border-border bg-card px-4 text-start text-xs font-bold text-destructive"
            >
              <LogOut className="size-4" />
              تسجيل الخروج
            </button>
          </section>
        ) : null}
      </main>
      <QworxBottomNav active="profile" />
    </div>
  );
}
