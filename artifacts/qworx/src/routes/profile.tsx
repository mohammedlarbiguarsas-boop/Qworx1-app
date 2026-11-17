import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Bookmark, ImagePlus, Plus, Settings, Star, UserCog, Wrench } from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useRequestUploadUrl } from "@workspace/api-client-react";

import { LanguageSelector, ScreenHeader } from "@/components/LanguageSelector";
import { useI18n, type TranslationKey } from "@/lib/i18n";
import { professions, useProfession } from "@/lib/profession";
import coverImage from "@/assets/feed-workshop-sofa.jpg";
import workshopAvatar from "@/assets/avatar-nour.jpg";
import showroomImage from "@/assets/feed-showroom.jpg";
import woodImage from "@/assets/mat-wood.jpg";
import customImage from "@/assets/feed-worker-sofa.jpg";
import { ProfileEditor, profileImageUrl } from "@/components/ProfileEditor";
import { useQworxState } from "@/lib/qworx";
import { PostDeleteOptions } from "@/components/PostDeleteOptions";

type WorkshopWork = {
  id: string;
  title: string;
  titleKey?: TranslationKey;
  category: string;
  categoryKey?: TranslationKey;
  image: string;
};

const workshopWorks: WorkshopWork[] = [
  { id: "work-sofa", title: "", titleKey: "workshop.gallery.sampleSofa", category: "", categoryKey: "workshop.gallery.sofas", image: coverImage },
  { id: "work-bedroom", title: "", titleKey: "workshop.gallery.sampleBedroom", category: "", categoryKey: "workshop.gallery.bedrooms", image: showroomImage },
  { id: "work-kitchen", title: "", titleKey: "workshop.gallery.sampleKitchen", category: "", categoryKey: "workshop.gallery.kitchens", image: woodImage },
  { id: "work-custom", title: "", titleKey: "workshop.gallery.sampleCustom", category: "", categoryKey: "workshop.gallery.custom", image: customImage },
];
const workshopWorkStorageKey = "qworx.workshop.profile.works.v1";

function OwnerStars() {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label="4.8 stars">
      {[1, 2, 3, 4, 5].map((star) => (
        <Star key={star} className={`size-3.5 ${star < 5 ? "fill-rating text-rating" : "fill-rating/70 text-rating"}`} />
      ))}
    </span>
  );
}

function readWorkshopWorks() {
  try {
    const saved = localStorage.getItem(workshopWorkStorageKey);
    return saved ? (JSON.parse(saved) as WorkshopWork[]) : workshopWorks;
  } catch {
    return workshopWorks;
  }
}

function OwnerWorkshopProfile() {
  const { t, dir, formatDate } = useI18n();
  const [tab, setTab] = useState<"posts" | "gallery">("posts");
  const [works, setWorks] = useState<WorkshopWork[]>(workshopWorks);
  const [category, setCategory] = useState("");
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState("");
  const [newCategory, setNewCategory] = useState("");
  const [image, setImage] = useState("");
  const [storageError, setStorageError] = useState(false);
  const { state, action } = useQworxState();
  const profile = state?.profile;
  const requestUploadUrl = useRequestUploadUrl();
  const [postCaption, setPostCaption] = useState("");
  const [postImage, setPostImage] = useState<File | null>(null);
  const [postError, setPostError] = useState("");
  const ownerPosts = state?.feedPosts?.filter((post) => post.workerId === profile?.id) ?? [];

  const publishOwnerPost = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!postCaption.trim()) return;
    setPostError("");
    try {
      let mediaUrl: string | undefined;
      if (postImage) {
        const upload = await requestUploadUrl.mutateAsync({ data: { name: postImage.name, size: postImage.size, contentType: postImage.type } });
        const response = await fetch(upload.uploadURL, { method: "PUT", headers: { "Content-Type": postImage.type }, body: postImage });
        if (!response.ok) throw new Error("Upload failed");
        mediaUrl = upload.objectPath;
      }
      await action.mutateAsync({ data: { action: "publishPost", data: { caption: postCaption.trim(), ...(mediaUrl ? { mediaUrl } : {}) } } });
      setPostCaption("");
      setPostImage(null);
    } catch {
      setPostError("تعذر نشر المنشور. حاول مرة أخرى.");
    }
  };

  useEffect(() => setWorks(readWorkshopWorks()), []);

  const categories = useMemo(
    () => [...new Set(works.map((work) => work.categoryKey ? t(work.categoryKey) : work.category).filter(Boolean))],
    [works, t],
  );
  const visibleWorks = category
    ? works.filter((work) => (work.categoryKey ? t(work.categoryKey) : work.category) === category)
    : works;

  const submitWork = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!title.trim() || !newCategory.trim() || !image) return;
    const next = [{ id: `work-${Date.now()}`, title: title.trim(), category: newCategory.trim(), image }, ...works];
    try {
      localStorage.setItem(workshopWorkStorageKey, JSON.stringify(next));
      setWorks(next);
      setTitle("");
      setNewCategory("");
      setImage("");
      setAdding(false);
      setStorageError(false);
    } catch {
      setStorageError(true);
    }
  };

  return (
    <div dir={dir} className="min-h-screen bg-background pb-16">
      <div className="mx-auto max-w-md">
        <header className="flex items-center justify-between px-6 pb-4 pt-8">
          <div className="flex items-center gap-3">
            <Link to="/" aria-label={t("common.back")} className="flex size-9 items-center justify-center rounded-full border border-border text-foreground">
              <span className="text-lg leading-none">{dir === "rtl" ? "→" : "←"}</span>
            </Link>
            <h1 className="text-2xl font-extrabold tracking-tight text-foreground">{t("profile.title")}</h1>
          </div>
          <Link to="/settings" aria-label={t("profile.settings")} title={t("profile.settings")} className="flex size-10 items-center justify-center rounded-full border border-border text-foreground">
            <Settings className="size-[18px]" />
          </Link>
        </header>

        <main className="px-5">
          <section className="overflow-hidden rounded-3xl bg-card" style={{ boxShadow: "var(--shadow-soft)" }}>
            <div className="h-32 overflow-hidden bg-surface">
              <img src={profileImageUrl(profile?.coverUrl) || coverImage} alt="" className="size-full object-cover" />
            </div>
            <div className="px-4 pb-5 text-center">
              <img src={profileImageUrl(profile?.avatarUrl) || workshopAvatar} alt="" className="-mt-12 mx-auto size-24 rounded-full border-4 border-card object-cover" />
              <h2 className="mt-2 text-[22px] font-extrabold text-foreground">{profile?.name || t("workshop.name")}</h2>
              {profile?.bio ? <p className="mx-auto mt-1 max-w-sm text-[12px] text-muted-foreground">{profile.bio}</p> : null}
              {profile?.city ? <p className="mt-1 text-[12px] text-muted-foreground">{profile.city}</p> : null}
              {profile?.phone ? <p className="mt-1 text-[12px] text-muted-foreground">{profile.phone}</p> : null}
              <p className="mt-2 inline-flex items-center gap-2 text-[13px] font-semibold text-foreground">
                <span>4.8</span><OwnerStars />
              </p>
            </div>
          </section>

          <ProfileEditor />
          <Link to="/management" className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-primary px-4 py-3.5 text-[14px] font-bold text-primary-foreground shadow-sm">
            <Wrench className="size-4" />
            إدارة الورشة
          </Link>
          <Link to="/suppliers/favorites" className="mt-2 flex w-full items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3 text-[13px] font-bold text-foreground">
            <Bookmark className="size-4 text-muted-foreground" />
            {t("supplier.savedSuppliers")}
          </Link>

          <div className="mt-5 grid grid-cols-2 rounded-2xl bg-surface p-1">
            {(["posts", "gallery"] as const).map((item) => (
              <button key={item} type="button" onClick={() => setTab(item)} aria-pressed={tab === item}
                className={`rounded-xl px-3 py-3 text-[13px] font-bold ${tab === item ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"}`}>
                {t(item === "posts" ? "workshop.profile.posts" : "workshop.profile.gallery")}
              </button>
            ))}
          </div>

          {tab === "posts" ? (
            <section className="mt-4 space-y-4">
              <form onSubmit={publishOwnerPost} className="space-y-2 rounded-2xl border border-border bg-card p-3">
                <textarea value={postCaption} onChange={(event) => setPostCaption(event.target.value)} maxLength={1000} placeholder="اكتب منشوراً للورشة" className="min-h-20 w-full rounded-xl bg-surface p-3 text-sm" />
                <div className="flex items-center gap-2">
                  <input type="file" accept="image/*" onChange={(event) => setPostImage(event.currentTarget.files?.[0] ?? null)} className="min-w-0 flex-1 text-xs" />
                  <button type="submit" disabled={!postCaption.trim() || action.isPending || requestUploadUrl.isPending} className="rounded-xl bg-foreground px-4 py-2 text-xs font-bold text-background">نشر</button>
                </div>
                {postImage ? <p className="text-xs text-muted-foreground">{postImage.name}</p> : null}
                {postError ? <p role="alert" className="text-xs text-destructive">{postError}</p> : null}
              </form>
              {ownerPosts.length ? ownerPosts.map((post) => (
                <article key={post.id} className="overflow-hidden rounded-3xl bg-card">
                  <p className="p-4 text-sm">{post.caption || "صورة من الورشة"}</p>
                  {post.mediaUrl ? <img src={profileImageUrl(post.mediaUrl)} alt="" className="max-h-80 w-full object-cover" /> : null}
                  <div className="flex items-center justify-between p-3">
                    <span className="text-xs text-muted-foreground">إعجاب · {post.likeCount}</span>
                    <PostDeleteOptions hasImage={!!post.mediaUrl} hasText={!!post.caption.trim()} label="حذف المنشور" onDelete={(mode) => {
                      if (mode === "all" && !window.confirm("هل تريد حذف المنشور بالكامل؟")) return;
                      void action.mutateAsync({ data: { action: "deletePost", data: { postId: post.id, mode } } });
                    }} />
                  </div>
                </article>
              )) : <p className="py-4 text-center text-[13px] text-muted-foreground">{t("supplier.noPosts")}</p>}
            </section>
          ) : (
            <section className="mt-4">
              <div className="flex gap-2 overflow-x-auto pb-2">
                {["", ...categories].map((item) => (
                  <button key={item || "all"} type="button" onClick={() => setCategory(item)} aria-pressed={category === item}
                    className={`shrink-0 rounded-full px-4 py-2 text-[12px] font-semibold ${category === item ? "bg-foreground text-background" : "bg-surface text-secondary-foreground"}`}>
                    {item || t("supplier.category.all")}
                  </button>
                ))}
              </div>
              <button type="button" onClick={() => setAdding((value) => !value)} className="mt-2 flex w-full items-center justify-center gap-2 rounded-2xl bg-foreground px-4 py-3 text-[13px] font-bold text-background">
                <Plus className="size-4" />{t("workshop.profile.addWork")}
              </button>
              {adding ? (
                <form onSubmit={submitWork} className="mt-3 space-y-3 rounded-2xl border border-border bg-card p-4">
                  <input value={title} onChange={(event) => setTitle(event.target.value)} placeholder={t("workshop.profile.workTitle")} className="h-11 w-full rounded-xl border border-border bg-background px-3 text-[13px]" required />
                  <input value={newCategory} onChange={(event) => setNewCategory(event.target.value)} placeholder={t("workshop.profile.category")} className="h-11 w-full rounded-xl border border-border bg-background px-3 text-[13px]" required />
                  <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-border px-3 py-3 text-[12px] font-semibold text-secondary-foreground">
                    <ImagePlus className="size-4" />{t("workshop.profile.image")}
                    <input type="file" accept="image/*" className="sr-only" onChange={(event) => {
                      const file = event.currentTarget.files?.[0];
                      if (!file) return;
                      const reader = new FileReader();
                      reader.onload = () => setImage(typeof reader.result === "string" ? reader.result : "");
                      reader.readAsDataURL(file);
                    }} />
                  </label>
                  {image ? <img src={image} alt="" className="aspect-video w-full rounded-xl object-cover" /> : null}
                  {storageError ? <p role="alert" className="text-[12px] text-destructive">{t("workshop.profile.storageError")}</p> : null}
                  <button type="submit" className="w-full rounded-xl bg-foreground py-3 text-[13px] font-bold text-background">{t("workshop.profile.publish")}</button>
                </form>
              ) : null}
              <div className="mt-4 grid grid-cols-2 gap-3">
                {visibleWorks.map((work) => (
                  <article key={work.id} className="overflow-hidden rounded-2xl bg-card" style={{ boxShadow: "var(--shadow-soft)" }}>
                    <img src={work.image} alt={work.title || (work.titleKey ? t(work.titleKey) : "")} className="aspect-square w-full object-cover" />
                    <div className="p-3">
                      <p className="truncate text-[13px] font-bold text-foreground">{work.titleKey ? t(work.titleKey) : work.title}</p>
                      <p className="mt-1 truncate text-[11px] text-muted-foreground">{work.categoryKey ? t(work.categoryKey) : work.category}</p>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          )}
        </main>
      </div>
    </div>
  );
}

export const Route = createFileRoute("/profile")({
  head: () => ({
    meta: [
      { title: "Profile & Language — Qworx Workshop" },
      {
        name: "description",
        content:
          "Manage your Qworx workshop profile and switch the app language between Arabic, French and English.",
      },
      { property: "og:title", content: "Profile & Language — Qworx Workshop" },
      {
        property: "og:description",
        content: "Switch the Qworx interface between Arabic, French and English at any time.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ProfileScreen,
});

function ProfileScreen() {
  const { t } = useI18n();
  const { profession } = useProfession();
  const { state } = useQworxState();
  const navigate = useNavigate();
  const current = professions.find((p) => p.id === profession);
  useEffect(() => {
    if (profession === "worker") navigate({ to: "/artisan/profile" });
  }, [navigate, profession]);

  if (profession !== "workshopOwner") {
    return (
      <div className="min-h-screen bg-background pb-16">
        <div className="mx-auto max-w-md">
          <ScreenHeader title={t("profile.title")} backTo="/" />
          <main className="space-y-6 px-6">
            <section className="rounded-3xl border border-border bg-card p-5 shadow-sm">
              {state?.profile?.coverUrl ? <img src={profileImageUrl(state.profile.coverUrl)} alt="" className="mb-4 h-24 w-full rounded-2xl object-cover" /> : null}
              {state?.profile?.avatarUrl ? <img src={profileImageUrl(state.profile.avatarUrl)} alt="" className="size-16 rounded-2xl object-cover" /> : null}
              <p className="mt-2 text-[17px] font-bold text-foreground">{state?.profile?.name || t("workshop.name")}</p>
              <p className="mt-1 text-[13px] text-muted-foreground">
                {current ? `${current.emoji} ${t(current.titleKey)}` : t("profile.account")}
              </p>
              {state?.profile?.bio ? <p className="mt-2 text-[12px] leading-relaxed text-secondary-foreground">{state.profile.bio}</p> : null}
              {state?.profile?.city ? <p className="mt-1 text-[12px] text-muted-foreground">{state.profile.city}</p> : null}
              {state?.profile?.phone ? <p className="mt-1 text-[12px] text-muted-foreground">{state.profile.phone}</p> : null}
            </section>
            <ProfileEditor />
            <section className="grid gap-2">
              <Link to="/suppliers/favorites" data-testid="link-account-saved-suppliers" className="flex min-h-14 items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3 text-[13px] font-bold text-foreground">
                <Bookmark className="size-4 text-muted-foreground" />
                {t("supplier.savedSuppliers")}
              </Link>
              {state?.profile?.role === "supplier" ? (
                <Link to="/suppliers/$supplierId" params={{ supplierId: state.profile.id }} data-testid="link-account-public-supplier-profile" className="flex min-h-14 items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3 text-[13px] font-bold text-foreground">
                  <UserCog className="size-4 text-muted-foreground" />
                  {t("supplier.supplierProfile")}
                </Link>
              ) : null}
            </section>
            <section className="space-y-3">
              <h2 className="px-1 text-[13px] font-bold uppercase tracking-wide text-muted-foreground">
                {t("profile.language")}
              </h2>
              <LanguageSelector />
            </section>
            <Link to="/onboarding" className="flex items-center gap-3 rounded-3xl border border-border bg-card px-5 py-4 shadow-sm">
              <UserCog className="size-[18px] text-muted-foreground" />
              <span className="text-[15px] font-semibold text-foreground">{t("profession.change")}</span>
            </Link>
            <Link to="/settings" className="flex items-center gap-3 rounded-3xl border border-border bg-card px-5 py-4 shadow-sm">
              <Settings className="size-[18px] text-muted-foreground" />
              <span className="text-[15px] font-semibold text-foreground">{t("profile.settings")}</span>
            </Link>
          </main>
        </div>
      </div>
    );
  }

  return <OwnerWorkshopProfile />;
}
