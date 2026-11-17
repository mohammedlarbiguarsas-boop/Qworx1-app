import { Link, useNavigate } from "@tanstack/react-router";
import { useClerk } from "@clerk/react";
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  BriefcaseBusiness,
  Check,
  ChevronRight,
  Clock3,
  Edit3,
  Heart,
  LogOut,
  MapPin,
  MessageCircle,
  Play,
  Plus,
  ImagePlus,
  Phone,
  Trash2,
  Send,
  Sparkles,
  SlidersHorizontal,
  Settings,
  UserRound,
  UsersRound,
  Wrench,
} from "lucide-react";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";

import { FeedQuickFilters, ProfessionalFeed, type FeedFilter } from "@/components/ProfessionalFeed";
import { QworxBottomNav } from "@/components/QworxBottomNav";
import { ArtisanWorkPortfolio } from "@/components/ArtisanWorkPortfolio";
import { ProfileEditor, profileImageUrl } from "@/components/ProfileEditor";
import {
  artisanAvatar,
  artisanConnections,
  defaultArtisanProfile,
  opportunities,
  portfolioItems,
  readAppliedOpportunities,
  readArtisanProfile,
  readSpecialties,
  saveAppliedOpportunities,
  saveArtisanProfile,
  saveSpecialties,
  specialtyOptions,
  type ArtisanProfile,
  type ArtisanSpecialty,
} from "@/lib/artisan";
import { useI18n, type TranslationKey } from "@/lib/i18n";
import { useProfession } from "@/lib/profession";
import { useQworxState } from "@/lib/qworx";
import { PostDeleteOptions } from "@/components/PostDeleteOptions";
import { useRequestUploadUrl } from "@workspace/api-client-react";
import workSampleVideo from "@/assets/work-sample-loop.mp4";

function Surface({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`rounded-3xl border border-border bg-card ${className}`} style={{ boxShadow: "var(--shadow-soft)" }}>
      {children}
    </div>
  );
}

export function ArtisanHeader({
  title,
  backTo = "/artisan",
  action,
  backOpportunityId,
}: {
  title: string;
  backTo?: "/artisan" | "/artisan/profile" | "/artisan/work" | "/artisan/opportunities" | "/artisan/connections";
  action?: React.ReactNode;
  backOpportunityId?: string;
}) {
  const { dir } = useI18n();
  const BackIcon = dir === "rtl" ? ArrowRight : ArrowLeft;
  return (
    <header className="flex items-center justify-between px-5 pb-4 pt-7">
      {backOpportunityId ? (
        <Link
          to="/artisan/opportunities/$opportunityId"
          params={{ opportunityId: backOpportunityId }}
          aria-label={title}
          data-testid="link-artisan-back"
          className="flex size-10 items-center justify-center rounded-full border border-border bg-card text-foreground"
        >
          <BackIcon className="size-[17px]" />
        </Link>
      ) : (
        <Link
          to={backTo}
          aria-label={title}
          data-testid="link-artisan-back"
          className="flex size-10 items-center justify-center rounded-full border border-border bg-card text-foreground"
        >
          <BackIcon className="size-[17px]" />
        </Link>
      )}
      <h1 className="text-[17px] font-extrabold tracking-tight text-foreground">{title}</h1>
      <div className="flex size-10 items-center justify-center">{action}</div>
    </header>
  );
}

export function ArtisanNav({ active }: { active: "home" | "profile" | "work" | "opportunities" | "connections" | "market" }) {
  const selected = active === "home" ? "home" : active === "market" ? "marketplace" : "profile";
  return <QworxBottomNav active={selected} homeTo="/artisan" marketplaceTo="/artisan/market" profileTo="/artisan/profile" />;
}

function SpecialtyPill({ specialty }: { specialty: ArtisanSpecialty }) {
  const { t } = useI18n();
  const labelKey = specialtyOptions.find((option) => option.id === specialty)?.labelKey;
  return labelKey ? <span className="rounded-full bg-surface px-3 py-1.5 text-[11px] font-bold text-secondary-foreground">{t(labelKey)}</span> : null;
}

export function ArtisanSpecialtyScreen() {
  const { t, dir } = useI18n();
  const navigate = useNavigate();
  const { action } = useQworxState();
  const [selected, setSelected] = useState<ArtisanSpecialty[]>(() => readSpecialties());

  const toggle = (id: ArtisanSpecialty) => {
    setSelected((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  };
  const save = async () => {
    if (!selected.length) return;
    const profile = readArtisanProfile();
    try {
      await action.mutateAsync({
        data: {
          action: "saveProfile",
          data: { role: "worker", name: profile.name, bio: profile.description, city: profile.city, specialties: selected },
        },
      });
      saveSpecialties(selected);
      navigate({ to: "/artisan" });
    } catch {
      /* Keep the user on the form so they can retry when connected. */
    }
  };

  return (
    <div dir={dir} className="min-h-screen bg-background">
      <main className="mx-auto max-w-md px-5 pb-10 pt-14">
        <Link to="/onboarding" data-testid="link-specialty-back" className="inline-flex items-center gap-2 text-[13px] font-bold text-muted-foreground">
          <ArrowLeft className="size-4 rtl:rotate-180" />
          {t("artisan.back")}
        </Link>
        <div className="mt-10">
          <div className="flex size-12 items-center justify-center rounded-2xl bg-foreground text-background">
            <Wrench className="size-6" />
          </div>
          <h1 className="mt-6 text-[30px] font-extrabold leading-[1.05] tracking-[-0.045em] text-foreground">{t("artisan.specialty.title")}</h1>
          <p className="mt-3 max-w-[330px] text-[14px] leading-relaxed text-muted-foreground">{t("artisan.specialty.subtitle")}</p>
        </div>

        <div className="mt-9 grid grid-cols-2 gap-2.5">
          {specialtyOptions.map(({ id, labelKey }) => {
            const active = selected.includes(id);
            return (
              <button
                key={id}
                type="button"
                onClick={() => toggle(id)}
                data-testid={`button-specialty-${id}`}
                className={`relative min-h-[76px] rounded-2xl border px-3.5 py-3 text-start transition-transform duration-200 active:scale-[0.98] ${active ? "border-foreground bg-foreground text-background" : "border-border bg-card text-foreground"}`}
              >
                <span className="pr-5 text-[13px] font-bold leading-snug">{t(labelKey)}</span>
                <span className={`absolute end-3 top-3 flex size-4 items-center justify-center rounded-full border ${active ? "border-background bg-background text-foreground" : "border-border"}`}>
                  {active ? <Check className="size-3" /> : null}
                </span>
              </button>
            );
          })}
        </div>
        <div className="mt-5 flex items-center justify-between">
          <p className="text-[12px] font-semibold text-muted-foreground">
            {selected.length === 0 ? t("artisan.specialty.helper") : t("artisan.specialty.selected", { count: selected.length })}
          </p>
          <button
            type="button"
            disabled={selected.length === 0}
            data-testid="button-specialty-continue"
            onClick={() => void save()}
            className="inline-flex items-center gap-2 rounded-full bg-foreground px-5 py-3 text-[13px] font-bold text-background transition-transform active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
          >
            {action.isPending ? "جارٍ الحفظ…" : t("artisan.specialty.continue")}
            <ArrowRight className="size-4 rtl:rotate-180" />
          </button>
        </div>
      </main>
    </div>
  );
}

function ArtisanProfileCard({ profile, compact = false, avatarUrl, phone }: { profile: ArtisanProfile; compact?: boolean; avatarUrl?: string | undefined; phone?: string | undefined }) {
  const { t } = useI18n();
  const specialties = profile.specialties.length ? profile.specialties : defaultArtisanProfile.specialties;
  return (
    <Surface className={compact ? "p-4" : "overflow-hidden"}>
      <div className={`flex items-center gap-3 ${compact ? "" : "bg-foreground px-5 py-5 text-background"}`}>
        <img src={profileImageUrl(avatarUrl) || artisanAvatar} alt={profile.name} className="size-14 rounded-2xl object-cover" />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <p className="truncate text-[17px] font-extrabold">{profile.name}</p>
            <BadgeCheck className={`size-4 shrink-0 ${compact ? "text-primary" : "text-background"}`} />
          </div>
          <p className={`mt-0.5 text-[12px] font-medium ${compact ? "text-muted-foreground" : "text-background/70"}`}>{profile.city || t("artisan.profile.location")}</p>
        </div>
        {!compact ? <Link to="/artisan/profile" data-testid="link-edit-artisan-profile" className="flex size-9 items-center justify-center rounded-full bg-background/15"><Edit3 className="size-4" /></Link> : null}
      </div>
      <div className={`${compact ? "pt-3" : "px-5 pb-5 pt-4"}`}>
        <div className="flex flex-wrap gap-1.5">
          {specialties.slice(0, 3).map((specialty) => <SpecialtyPill key={specialty} specialty={specialty} />)}
        </div>
        {profile.description ? <p className={`${compact ? "pt-2" : "mt-4"} text-[13px] leading-relaxed text-secondary-foreground`}>{profile.description}</p> : null}
        {phone ? <a href={`tel:${phone.replace(/\s/g, "")}`} className="mt-2 inline-block text-[12px] font-semibold text-primary">{phone}</a> : null}
      </div>
    </Surface>
  );
}

export function ArtisanHomeScreen() {
  const { t, dir } = useI18n();
  const [feedFilter, setFeedFilter] = useState<FeedFilter>("all");
  const [caption, setCaption] = useState("");
  const [postImage, setPostImage] = useState<File | null>(null);
  const [postImagePreview, setPostImagePreview] = useState("");
  const [editingPostId, setEditingPostId] = useState("");
  const [editingCaption, setEditingCaption] = useState("");
  const [postError, setPostError] = useState("");
  const [postNotice, setPostNotice] = useState("");
  const { state: cloudState, action } = useQworxState();
  const requestUploadUrl = useRequestUploadUrl();

  const publishPost = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = caption.trim();
    if (!text || action.isPending || requestUploadUrl.isPending) return;
    setPostError("");
    setPostNotice("");
    try {
      let mediaUrl: string | undefined;
      if (postImage) {
        const upload = await requestUploadUrl.mutateAsync({
          data: { name: postImage.name, size: postImage.size, contentType: postImage.type },
        });
        const response = await fetch(upload.uploadURL, {
          method: "PUT",
          headers: { "Content-Type": postImage.type },
          body: postImage,
        });
        if (!response.ok) throw new Error("Image upload failed");
        mediaUrl = upload.objectPath;
      }
      await action.mutateAsync({
        data: { action: "publishPost", data: { caption: text, ...(mediaUrl ? { mediaUrl, mediaType: "photo" } : {}) } },
      });
      setCaption("");
      if (postImagePreview) URL.revokeObjectURL(postImagePreview);
      setPostImage(null);
      setPostImagePreview("");
      setPostNotice(t("artisan.home.posted"));
    } catch {
      setPostError(t("artisan.home.postError"));
    }
  };

  const toggleLike = (postId: string) =>
    action.mutateAsync({ data: { action: "togglePostLike", data: { postId } } }).catch(() => setPostError(t("artisan.post.actionError")));
  const savePostEdit = async (postId: string) => {
    const text = editingCaption.trim();
    if (!text) return;
    try {
      await action.mutateAsync({ data: { action: "updatePost", data: { postId, caption: text } } });
      setEditingPostId("");
      setPostError("");
    } catch {
      setPostError(t("artisan.post.actionError"));
    }
  };
  const deletePost = async (postId: string, mode: "image" | "text" | "all") => {
    if (mode === "all" && !window.confirm(t("artisan.post.confirmDelete"))) return;
    try {
      await action.mutateAsync({ data: { action: "deletePost", data: { postId, mode } } });
      setPostError("");
    } catch {
      setPostError(t("artisan.post.actionError"));
    }
  };

  return (
    <div dir={dir} className="min-h-screen bg-background pb-28">
      <main className="mx-auto max-w-md px-5 pb-10">
        <div className="sticky top-0 z-30 -mx-5 border-b border-border bg-background px-5 pb-2 pt-5 shadow-sm">
          <p className="text-[20px] font-extrabold text-foreground">Qworx</p>
          <FeedQuickFilters value={feedFilter} onChange={setFeedFilter} />
        </div>
        <div className="mt-4 flex items-center gap-3 rounded-2xl border border-border bg-card p-3 shadow-sm">
          <Link to="/artisan/profile" data-testid="link-artisan-avatar" aria-label={t("artisan.nav.profile")} className="shrink-0 rounded-full ring-2 ring-surface">
            <img src={profileImageUrl(cloudState?.profile?.avatarUrl) || artisanAvatar} alt={cloudState?.profile?.name || t("artisan.nav.profile")} className="size-11 rounded-full object-cover" />
          </Link>
          <form onSubmit={publishPost} className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <input
                value={caption}
                onChange={(event) => { setCaption(event.target.value); setPostNotice(""); }}
                maxLength={1000}
                data-testid="input-artisan-feed-post"
                aria-label={t("artisan.home.postPlaceholder")}
                placeholder={t("artisan.home.postPlaceholder")}
                className="h-11 min-w-0 flex-1 rounded-xl bg-surface px-3 text-[13px] text-foreground outline-none placeholder:text-muted-foreground focus:ring-2 focus:ring-foreground/10"
              />
              <label aria-label={t("artisan.post.addImage")} title={t("artisan.post.addImage")} className="flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-surface text-muted-foreground">
                <ImagePlus className="size-4" />
                <input type="file" accept="image/*" className="sr-only" data-testid="input-artisan-post-image" onChange={(event) => {
                  const file = event.currentTarget.files?.[0];
                  event.currentTarget.value = "";
                  if (!file) return;
                  if (!file.type.startsWith("image/") || file.size > 5_000_000) {
                    setPostError(t("artisan.post.imageError"));
                    return;
                  }
                  if (postImagePreview) URL.revokeObjectURL(postImagePreview);
                  setPostImage(file);
                  setPostImagePreview(URL.createObjectURL(file));
                  setPostError("");
                }} />
              </label>
              <button
                type="submit"
                disabled={!caption.trim() || action.isPending || requestUploadUrl.isPending}
                data-testid="button-publish-artisan-feed-post"
                className="flex h-11 shrink-0 items-center justify-center gap-1 rounded-xl bg-foreground px-3 text-background disabled:opacity-50"
                aria-label={action.isPending || requestUploadUrl.isPending ? t("artisan.home.publishing") : t("artisan.home.publish")}
              >
                {action.isPending || requestUploadUrl.isPending ? <span className="text-[10px] font-bold">…</span> : <><Send className="size-4" /><span className="text-[11px] font-bold">{t("artisan.home.publish")}</span></>}
              </button>
            </div>
            {postImagePreview ? <div className="relative mt-2 inline-block"><img src={postImagePreview} alt="" className="size-16 rounded-xl object-cover" /><button type="button" aria-label={t("artisan.post.removeImage")} onClick={() => { URL.revokeObjectURL(postImagePreview); setPostImage(null); setPostImagePreview(""); }} className="absolute -end-2 -top-2 flex size-6 items-center justify-center rounded-full bg-foreground text-background">×</button></div> : null}
          </form>
        </div>
        {postError ? <p role="alert" className="mt-2 px-1 text-[12px] font-semibold text-destructive">{postError}</p> : null}
        {postNotice ? <p role="status" className="mt-2 px-1 text-[12px] font-semibold text-emerald-700">{postNotice}</p> : null}

        <section className="mt-9">
          {cloudState?.posts?.length ? (
            <div className="mb-4 space-y-3">
              {cloudState.posts.map((post) => (
                <article key={post.id} className="rounded-2xl border border-border bg-card p-4 shadow-sm" data-testid={`card-artisan-post-${post.id}`}>
                  {editingPostId === post.id ? (
                    <div className="space-y-2">
                      <textarea value={editingCaption} maxLength={1000} onChange={(event) => setEditingCaption(event.target.value)} className="min-h-20 w-full rounded-xl border border-border bg-surface p-3 text-sm" />
                      <div className="flex gap-2">
                        <button type="button" onClick={() => void savePostEdit(post.id)} disabled={action.isPending} className="rounded-lg bg-foreground px-3 py-2 text-xs font-bold text-background">{t("artisan.post.save")}</button>
                        <button type="button" onClick={() => setEditingPostId("")} className="rounded-lg bg-surface px-3 py-2 text-xs font-bold">{t("artisan.post.cancel")}</button>
                      </div>
                    </div>
                  ) : <p className="text-[13px] leading-relaxed text-foreground">{post.caption}</p>}
                  {post.mediaUrl ? post.mediaType === "video" ? (
                    <video src={post.mediaUrl} controls playsInline className="mt-3 max-h-64 w-full rounded-xl bg-black object-cover" />
                  ) : (
                    <img src={profileImageUrl(post.mediaUrl)} alt="" className="mt-3 max-h-64 w-full rounded-xl object-cover" />
                  ) : null}
                  <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border pt-3">
                    <button type="button" aria-pressed={post.likedByMe} onClick={() => void toggleLike(post.id)} className={`inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-bold ${post.likedByMe ? "bg-rose-100 text-rose-700" : "bg-surface text-secondary-foreground"}`}>
                      <Heart className={`size-4 ${post.likedByMe ? "fill-current" : ""}`} />{t("artisan.post.like")} · {post.likeCount}
                    </button>
                    {cloudState.profile?.id === post.workerId ? (
                      <>
                        <button type="button" onClick={() => { setEditingPostId(post.id); setEditingCaption(post.caption); }} aria-label={t("artisan.post.edit")} className="flex size-9 items-center justify-center rounded-full bg-surface text-secondary-foreground"><Edit3 className="size-4" /></button>
                        <PostDeleteOptions hasImage={!!post.mediaUrl} hasText={!!post.caption.trim()} label={t("artisan.post.delete")} onDelete={(mode) => void deletePost(post.id, mode)} />
                      </>
                    ) : null}
                    {cloudState.profile?.phone && cloudState.profile.id !== post.workerId ? (
                      <a href={`tel:${cloudState.profile.phone.replace(/\s/g, "")}`} className="ms-auto inline-flex items-center gap-1.5 rounded-full bg-foreground px-3 py-2 text-xs font-bold text-background"><Phone className="size-3.5" />{t("artisan.post.contact")}</a>
                    ) : null}
                  </div>
                </article>
              ))}
            </div>
          ) : null}
          <div className="mb-4 flex items-baseline justify-between">
            <h2 className="text-[17px] font-extrabold text-foreground">{t("artisan.home.feed")}</h2>
            <Heart className="size-[17px] text-muted-foreground" />
          </div>
          <ProfessionalFeed feedFilter={feedFilter} />
        </section>
      </main>
      <ArtisanNav active="home" />
    </div>
  );
}

export function ArtisanProfileScreen() {
  const { t, dir } = useI18n();
  const { clearProfession } = useProfession();
  const { signOut } = useClerk();
  const { state: cloudState, action } = useQworxState();
  const navigate = useNavigate();
  const [profile, setProfile] = useState<ArtisanProfile>(() => readArtisanProfile());
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState(false);
  const [profileError, setProfileError] = useState("");
  const [specialties] = useState<ArtisanSpecialty[]>(() => readSpecialties());
  const visibleProfile = {
    ...(specialties.length ? { ...profile, specialties } : profile),
    city: profile.city === defaultArtisanProfile.city ? t("artisan.profile.location") : profile.city,
    description: profile.description === defaultArtisanProfile.description ? t("artisan.profile.bio") : profile.description,
  };
  const skillKeys = ["artisan.profile.skillOne", "artisan.profile.skillTwo", "artisan.profile.skillThree"] as TranslationKey[];

  useEffect(() => {
    if (!saved) return;
    const timer = window.setTimeout(() => setSaved(false), 1800);
    return () => window.clearTimeout(timer);
  }, [saved]);

  const update = (field: keyof ArtisanProfile, value: string) => setProfile((current) => ({ ...current, [field]: value }));
  const saveCloudProfile = async () => {
    const next = { ...profile, city: visibleProfile.city, description: visibleProfile.description, specialties: visibleProfile.specialties };
    try {
      await action.mutateAsync({
        data: { action: "saveProfile", data: { role: "worker", name: next.name, bio: next.description, city: next.city, specialties: next.specialties } },
      });
      saveArtisanProfile(next);
      setEditing(false);
      setSaved(true);
      setProfileError("");
    } catch {
      setProfileError("تعذر حفظ الملف السحابي. حاول مجدداً.");
    }
  };
  const publishWork = async (item: (typeof portfolioItems)[number]) => {
    try {
          await action.mutateAsync({
        data: { action: "publishPost", data: { caption: t(item.descriptionKey), mediaUrl: item.media === "video" ? workSampleVideo : item.image, mediaType: item.media } },
      });
    } catch {
      setProfileError("تعذر نشر العمل. تحقق من تسجيل الدخول.");
    }
  };
  return (
    <div dir={dir} className="min-h-screen bg-background pb-28">
      <main className="mx-auto max-w-md">
        <ArtisanHeader title={t("artisan.profile.title")} action={<div className="flex items-center gap-1"><Link to="/settings" aria-label={t("profile.settings")} title={t("profile.settings")} className="flex size-9 items-center justify-center rounded-full bg-surface"><Settings className="size-4" /></Link><button type="button" onClick={() => setEditing((value) => !value)} data-testid="button-edit-artisan-profile" className="flex size-9 items-center justify-center rounded-full bg-surface"><Edit3 className="size-4" /></button></div>} />
        <div className="space-y-6 px-5">
          {cloudState?.profile?.coverUrl ? <img src={profileImageUrl(cloudState.profile.coverUrl)} alt="" className="h-32 w-full rounded-3xl object-cover" /> : null}
          <ArtisanProfileCard profile={{ ...visibleProfile, name: cloudState?.profile?.name || visibleProfile.name }} compact avatarUrl={cloudState?.profile?.avatarUrl} phone={cloudState?.profile?.phone} />
          <ProfileEditor onSaved={(next) => {
            const updated = { ...profile, name: next.name, city: next.city, description: next.bio };
            setProfile(updated);
            saveArtisanProfile(updated);
          }} />

          <section className="space-y-3">
            <h2 className="px-1 text-[13px] font-extrabold text-muted-foreground">{t("artisan.profile.sections")}</h2>
            <div className="grid grid-cols-2 gap-2">
              <Link to="/artisan/work" data-testid="link-account-my-work" className="flex min-h-14 items-center gap-2 rounded-2xl border border-border bg-card px-3 py-3 text-[12px] font-bold text-foreground">
                <BriefcaseBusiness className="size-4 shrink-0 text-muted-foreground" />{t("artisan.nav.work")}
              </Link>
              <Link to="/artisan/opportunities" data-testid="link-account-opportunities" className="flex min-h-14 items-center gap-2 rounded-2xl border border-border bg-card px-3 py-3 text-[12px] font-bold text-foreground">
                <BadgeCheck className="size-4 shrink-0 text-muted-foreground" />{t("artisan.nav.opportunities")}
              </Link>
              <Link to="/artisan/connections" data-testid="link-account-connections" className="flex min-h-14 items-center gap-2 rounded-2xl border border-border bg-card px-3 py-3 text-[12px] font-bold text-foreground">
                <UsersRound className="size-4 shrink-0 text-muted-foreground" />{t("artisan.nav.connections")}
              </Link>
              <Link to="/artisan/specialty" data-testid="link-account-specialties" className="flex min-h-14 items-center gap-2 rounded-2xl border border-border bg-card px-3 py-3 text-[12px] font-bold text-foreground">
                <SlidersHorizontal className="size-4 shrink-0 text-muted-foreground" />{t("artisan.profile.specialties")}
              </Link>
            </div>
          </section>

          <Surface className="p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-[14px] font-extrabold text-foreground">{t("artisan.profile.name")}</h2>
              <span className="rounded-full bg-surface px-2.5 py-1 text-[10px] font-bold text-muted-foreground">{editing ? t("artisan.profile.edit") : t("artisan.profile.availableNow")}</span>
            </div>
            <div className="mt-4 space-y-3">
              <label className="block">
                <span className="mb-1.5 block text-[11px] font-bold text-muted-foreground">{t("artisan.profile.name")}</span>
                <input value={profile.name} onChange={(event) => update("name", event.target.value)} disabled={!editing} data-testid="input-artisan-name" className="w-full rounded-2xl border border-border bg-surface px-3.5 py-3 text-[13px] font-semibold text-foreground outline-none focus:border-foreground disabled:opacity-75" />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-[11px] font-bold text-muted-foreground">{t("artisan.profile.city")}</span>
                <span className="relative block"><MapPin className="absolute start-3.5 top-3.5 size-4 text-muted-foreground" /><input value={visibleProfile.city} onChange={(event) => update("city", event.target.value)} disabled={!editing} data-testid="input-artisan-city" className="w-full rounded-2xl border border-border bg-surface py-3 ps-10 pe-3.5 text-[13px] font-semibold text-foreground outline-none focus:border-foreground disabled:opacity-75" /></span>
              </label>
              <label className="block">
                <span className="mb-1.5 block text-[11px] font-bold text-muted-foreground">{t("artisan.profile.description")}</span>
                <textarea value={visibleProfile.description} onChange={(event) => update("description", event.target.value)} disabled={!editing} data-testid="input-artisan-description" rows={3} className="w-full resize-none rounded-2xl border border-border bg-surface px-3.5 py-3 text-[13px] leading-relaxed text-foreground outline-none focus:border-foreground disabled:opacity-75" />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-[11px] font-bold text-muted-foreground">{t("artisan.profile.experience")}</span>
                <input value={profile.years} onChange={(event) => update("years", event.target.value)} disabled={!editing} data-testid="input-artisan-years" inputMode="numeric" className="w-full rounded-2xl border border-border bg-surface px-3.5 py-3 text-[13px] font-semibold text-foreground outline-none focus:border-foreground disabled:opacity-75" />
              </label>
              <div className="flex items-center justify-between rounded-2xl border border-border bg-surface px-3.5 py-3">
                <div>
                  <p className="text-[11px] font-bold text-muted-foreground">{t("artisan.profile.availability")}</p>
                  <p className="mt-1 text-[13px] font-extrabold text-foreground">{profile.available ? t("artisan.profile.availableNow") : t("artisan.profile.busy")}</p>
                </div>
                <button type="button" disabled={!editing} onClick={() => setProfile((current) => ({ ...current, available: !current.available }))} data-testid="button-toggle-artisan-availability" className={`relative h-6 w-11 rounded-full transition-colors ${profile.available ? "bg-foreground" : "bg-border"} disabled:opacity-60`}>
                  <span className={`absolute top-1 size-4 rounded-full bg-background transition-transform ${profile.available ? "end-1" : "start-1"}`} />
                </button>
              </div>
            </div>
            {editing ? <button type="button" disabled={action.isPending} onClick={() => void saveCloudProfile()} data-testid="button-save-artisan-profile" className="mt-4 w-full rounded-2xl bg-foreground px-4 py-3 text-[13px] font-bold text-background disabled:opacity-50">{action.isPending ? "جارٍ الحفظ…" : t("artisan.profile.save")}</button> : null}
            {profileError && <p role="alert" className="mt-3 text-center text-xs text-destructive">{profileError}</p>}
            {saved ? <p className="mt-3 text-center text-[12px] font-bold text-foreground">{t("artisan.profile.saved")}</p> : null}
          </Surface>

          <Surface className="p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-[14px] font-extrabold text-foreground">{t("artisan.profile.specialties")}</h2>
              <Link to="/artisan/specialty" data-testid="link-edit-artisan-specialties" className="text-[11px] font-bold text-muted-foreground">{t("artisan.profile.edit")}</Link>
            </div>
            <p className="mt-3 text-[11px] font-bold text-muted-foreground">{t("artisan.profile.mainSpecialty")}</p>
            <div className="mt-2 flex flex-wrap gap-2">{visibleProfile.specialties.slice(0, 1).map((specialty) => <SpecialtyPill key={specialty} specialty={specialty} />)}</div>
            <p className="mt-4 text-[11px] font-bold text-muted-foreground">{t("artisan.profile.additionalSpecialties")}</p>
            <div className="mt-2 flex flex-wrap gap-2">{visibleProfile.specialties.slice(1).map((specialty) => <SpecialtyPill key={specialty} specialty={specialty} />)}</div>
            <div className="mt-5 flex flex-wrap gap-2">{skillKeys.map((key) => <span key={key} className="rounded-full border border-border px-3 py-1.5 text-[11px] font-semibold text-secondary-foreground">{t(key)}</span>)}</div>
          </Surface>

          <section>
            <div className="flex items-end justify-between">
              <div>
                <h2 className="text-[20px] font-extrabold tracking-tight text-foreground">{t("artisan.profile.portfolio")}</h2>
                <p className="mt-1 text-[12px] text-muted-foreground">{t("artisan.profile.portfolioHint")}</p>
              </div>
              <button type="button" data-testid="button-add-artisan-work" className="flex size-9 items-center justify-center rounded-full bg-foreground text-background"><Plus className="size-4" /></button>
            </div>
            <div className="mt-4 space-y-3">
              {portfolioItems.map((item) => (
                <Surface key={item.id} className="flex gap-3 p-3">
                  <div className="relative size-[88px] shrink-0 overflow-hidden rounded-2xl">
                    <img src={item.image} alt={t(item.titleKey)} className="size-full object-cover" />
                    <span className="absolute bottom-1.5 start-1.5 rounded-md bg-foreground/75 px-1.5 py-1 text-[8px] font-extrabold text-background">{t(item.media === "video" ? "artisan.profile.video" : "artisan.profile.photo")}</span>
                  </div>
                  <div className="min-w-0 py-1">
                    <h3 className="text-[13px] font-extrabold text-foreground">{t(item.titleKey)}</h3>
                    <p className="mt-1.5 text-[11.5px] leading-relaxed text-muted-foreground">{t(item.descriptionKey)}</p>
                    <button type="button" onClick={() => void publishWork(item)} disabled={action.isPending} className="mt-2 text-[11px] font-bold text-primary disabled:opacity-50">نشر على الجدار</button>
                  </div>
                </Surface>
              ))}
            </div>
          </section>
          <button
            type="button"
            onClick={() => {
              void signOut({ redirectUrl: "/onboarding" }).then(clearProfession);
            }}
            data-testid="button-artisan-logout"
            className="flex w-full items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3.5 text-start text-[13px] font-bold text-foreground"
          >
            <LogOut className="size-4 text-muted-foreground" />
            {t("artisan.profile.logout")}
          </button>
        </div>
      </main>
      <ArtisanNav active="profile" />
    </div>
  );
}

export function ArtisanWorkScreen() {
  const { t, dir } = useI18n();
  return (
    <div dir={dir} className="min-h-screen bg-background pb-28">
      <main className="mx-auto max-w-md">
        <ArtisanHeader title={t("artisan.nav.work")} />
        <ArtisanWorkPortfolio />
      </main>
      <ArtisanNav active="work" />
    </div>
  );
}

function OpportunityCard({ id, image, workshopKey, specialtyKey, locationKey, durationKey, workTypeKey, descriptionKey, applied, contacted, onApply, onContact }: {
  id: string;
  image: string;
  workshopKey: TranslationKey;
  specialtyKey: TranslationKey;
  locationKey: TranslationKey;
  durationKey: TranslationKey;
  workTypeKey: TranslationKey;
  descriptionKey: TranslationKey;
  applied: boolean;
  contacted: boolean;
  onApply: (id: string) => void;
  onContact: (id: string) => void;
}) {
  const { t } = useI18n();
  return (
    <Surface className="overflow-hidden">
      <div className="flex items-start gap-3 px-4 pb-3 pt-4">
        <img src={image} alt={t(workshopKey)} className="size-12 shrink-0 rounded-2xl object-cover" />
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-[15px] font-extrabold text-foreground">{t(workshopKey)}</h2>
          <p className="mt-1 flex items-center gap-1.5 text-[11.5px] font-medium text-muted-foreground"><MapPin className="size-3.5" />{t(locationKey)}</p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-surface px-2.5 py-1 text-[9px] font-extrabold text-secondary-foreground"><span className="size-1.5 rounded-full bg-emerald-600" />{t("artisan.opportunities.available")}</span>
      </div>
      <div className="mx-4 flex flex-wrap gap-2 border-y border-border py-3">
        <span className="rounded-full bg-foreground px-3 py-1.5 text-[11px] font-bold text-background">{t(specialtyKey)}</span>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-surface px-3 py-1.5 text-[11px] font-bold text-secondary-foreground"><Clock3 className="size-3.5" />{t("artisan.opportunities.duration")}: {t(durationKey)}</span>
        <span className="rounded-full bg-surface px-3 py-1.5 text-[11px] font-bold text-secondary-foreground">{t(workTypeKey)}</span>
      </div>
      <div className="px-4 pb-4 pt-3">
        <p className="text-[12.5px] leading-relaxed text-secondary-foreground">{t(descriptionKey)}</p>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button type="button" onClick={() => onApply(id)} data-testid={`button-apply-opportunity-${id}`} className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-[11px] font-extrabold ${applied ? "bg-surface text-foreground" : "bg-foreground text-background"}`}>
            {applied && <Check className="size-3.5" />}{applied ? t("artisan.opportunities.applied") : t("artisan.opportunities.apply")}
          </button>
          <button type="button" onClick={() => onContact(id)} data-testid={`button-contact-opportunity-${id}`} className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-border px-3 py-2.5 text-[11px] font-extrabold text-foreground">
            <MessageCircle className="size-3.5" />{t("artisan.opportunities.contact")}
          </button>
        </div>
        {(applied || contacted) && (
          <p role="status" className="mt-3 rounded-xl bg-surface px-3 py-2.5 text-center text-[11px] font-semibold text-muted-foreground">
            {applied ? t("artisan.opportunities.applyConfirmation") : t("artisan.opportunities.contactConfirmation")}
          </p>
        )}
        <Link to="/artisan/opportunities/$opportunityId" params={{ opportunityId: id }} data-testid={`link-details-opportunity-${id}`} className="mt-3 inline-flex items-center gap-1.5 text-[11.5px] font-extrabold text-foreground">
          {t("artisan.opportunities.viewDetails")}<ChevronRight className="size-3.5 rtl:rotate-180" />
        </Link>
      </div>
    </Surface>
  );
}

export function ArtisanOpportunitiesScreen() {
  const { t, dir } = useI18n();
  const navigate = useNavigate();
  const { state: cloudState } = useQworxState();
  const [specialtyFilter, setSpecialtyFilter] = useState<ArtisanSpecialty | "all">("all");
  const [cityFilter, setCityFilter] = useState<"all" | "setif" | "bba" | "algiers">("all");
  const [localAppliedIds] = useState<string[]>(() => readAppliedOpportunities());
  const appliedIds = new Set([
    ...localAppliedIds,
    ...(cloudState?.applications ?? []).map((application) => application.opportunityId),
  ]);
  const [contactedId, setContactedId] = useState<string | null>(null);
  const filteredOpportunities = opportunities.filter((opportunity) =>
    (specialtyFilter === "all" || opportunity.specialty === specialtyFilter) &&
    (cityFilter === "all" || opportunity.city === cityFilter),
  );
  return (
    <div dir={dir} className="min-h-screen bg-background pb-28">
      <main className="mx-auto max-w-md">
        <ArtisanHeader title={t("artisan.opportunities.title")} />
        <div className="px-5">
          <div className="rounded-3xl bg-foreground px-5 py-5 text-background">
            <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-background/60">{t("artisan.home.nearYou")}</p>
            <p className="mt-2 text-[21px] font-extrabold tracking-tight">{t("artisan.opportunities.subtitle")}</p>
          </div>
          <section className="mt-4 rounded-3xl border border-border bg-card p-4" aria-label={t("artisan.opportunities.filters")}>
            <div className="flex items-center gap-2 text-[12px] font-extrabold text-foreground">
              <SlidersHorizontal className="size-4" />
              {t("artisan.opportunities.filters")}
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2.5">
              <label className="grid gap-1.5">
                <span className="text-[10px] font-extrabold uppercase tracking-wide text-muted-foreground">{t("artisan.opportunities.specialtyFilter")}</span>
                <select value={specialtyFilter} onChange={(event) => setSpecialtyFilter(event.target.value as ArtisanSpecialty | "all")} data-testid="select-opportunity-specialty" className="h-10 rounded-xl border border-border bg-background px-3 text-[12px] font-bold text-foreground outline-none">
                  <option value="all">{t("artisan.opportunities.allSpecialties")}</option>
                  {specialtyOptions.map((option) => <option key={option.id} value={option.id}>{t(option.labelKey)}</option>)}
                </select>
              </label>
              <div className="grid grid-cols-2 gap-2.5">
                <label className="grid gap-1.5">
                  <span className="text-[10px] font-extrabold uppercase tracking-wide text-muted-foreground">{t("artisan.opportunities.cityFilter")}</span>
                  <select value={cityFilter} onChange={(event) => setCityFilter(event.target.value as typeof cityFilter)} data-testid="select-opportunity-city" className="h-10 rounded-xl border border-border bg-background px-3 text-[12px] font-bold text-foreground outline-none">
                    <option value="all">{t("artisan.opportunities.allCities")}</option>
                    <option value="setif">{t("artisan.opportunity.locationSetif")}</option>
                    <option value="bba">{t("artisan.opportunity.locationBba")}</option>
                    <option value="algiers">{t("artisan.opportunity.locationAlgiers")}</option>
                  </select>
                </label>
              </div>
            </div>
          </section>
          <div className="mt-5 space-y-3.5">
            {filteredOpportunities.length > 0 ? filteredOpportunities.map((opportunity) => <OpportunityCard key={opportunity.id} {...opportunity} applied={appliedIds.has(opportunity.id)} contacted={contactedId === opportunity.id} onApply={(id) => void navigate({ to: "/artisan/opportunities/$opportunityId/apply", params: { opportunityId: id } })} onContact={(id) => {
              setContactedId(id);
              const phone = opportunities.find((item) => item.id === id)?.phone;
              if (phone) window.location.href = `tel:${phone}`;
            }} />) : (
              <Surface className="px-5 py-8 text-center">
                <p className="text-[13px] font-extrabold text-foreground">{t("artisan.opportunities.noResults")}</p>
                <p className="mt-1.5 text-[12px] text-muted-foreground">{t("artisan.opportunities.noResultsText")}</p>
              </Surface>
            )}
          </div>
        </div>
      </main>
      <ArtisanNav active="opportunities" />
    </div>
  );
}

export function ArtisanOpportunityDetailsScreen({ opportunityId }: { opportunityId: string }) {
  const { t, dir } = useI18n();
  const [contacted, setContacted] = useState(false);
  const opportunity = opportunities.find((item) => item.id === opportunityId);

  if (!opportunity) {
    return (
      <div dir={dir} className="min-h-screen bg-background">
        <ArtisanHeader title={t("artisan.opportunities.title")} backTo="/artisan/opportunities" />
        <main className="mx-auto max-w-md px-5">
          <Surface className="px-5 py-8 text-center">
            <p className="text-[13px] font-extrabold text-foreground">{t("artisan.opportunities.noResults")}</p>
            <Link to="/artisan/opportunities" className="mt-4 inline-flex text-[12px] font-extrabold text-foreground">{t("artisan.opportunities.backToList")}</Link>
          </Surface>
        </main>
      </div>
    );
  }

  return (
    <div dir={dir} className="min-h-screen bg-background pb-28">
      <main className="mx-auto max-w-md">
        <ArtisanHeader title={t("artisan.opportunities.detailsTitle")} backTo="/artisan/opportunities" />
        <div className="px-5">
          <Surface className="overflow-hidden">
            <div className="bg-foreground px-5 py-6 text-background">
              <div className="flex items-center gap-3">
                <img src={opportunity.image} alt={t(opportunity.workshopKey)} className="size-14 shrink-0 rounded-2xl object-cover" />
                <div className="min-w-0">
                  <h1 className="text-[19px] font-extrabold tracking-tight">{t(opportunity.workshopKey)}</h1>
                  <p className="mt-1.5 flex items-center gap-1.5 text-[12px] text-background/70"><MapPin className="size-3.5" />{t(opportunity.locationKey)}</p>
                </div>
              </div>
              <p className="mt-5 text-[19px] font-extrabold tracking-tight">{t(opportunity.titleKey)}</p>
            </div>
            <div className="space-y-4 px-5 py-5">
              <div className="flex flex-wrap gap-2">
                <span className="rounded-full bg-foreground px-3 py-1.5 text-[11px] font-bold text-background">{t(opportunity.specialtyKey)}</span>
                <span className="rounded-full bg-surface px-3 py-1.5 text-[11px] font-bold text-secondary-foreground">{t(opportunity.workTypeKey)}</span>
              </div>
              <div className="space-y-3 text-[12.5px] leading-relaxed text-secondary-foreground">
                <div><p className="font-extrabold text-foreground">{t("artisan.opportunities.workshopSummary")}</p><p className="mt-1">{t(opportunity.workshopSummaryKey)}</p></div>
                <div><p className="font-extrabold text-foreground">{t("artisan.opportunities.requiredSpecialty")}</p><p className="mt-1">{t(opportunity.specialtyKey)}</p></div>
                <div><p className="font-extrabold text-foreground">{t("artisan.opportunities.requiredSkills")}</p><p className="mt-1">{t(opportunity.requiredSkillsKey)}</p></div>
                <div><p className="font-extrabold text-foreground">{t("artisan.opportunities.fullDescription")}</p><p className="mt-1">{t(opportunity.descriptionKey)}</p></div>
                <div><p className="font-extrabold text-foreground">{t("artisan.opportunities.location")}</p><p className="mt-1">{t(opportunity.locationKey)}</p></div>
                <div><p className="font-extrabold text-foreground">{t("artisan.opportunities.duration")}</p><p className="mt-1">{t(opportunity.durationKey)} · {t(opportunity.dateKey)}</p></div>
                <div><p className="font-extrabold text-foreground">{t("artisan.opportunities.schedule")}</p><p className="mt-1">{t(opportunity.scheduleKey)}</p></div>
                <div><p className="font-extrabold text-foreground">{t("artisan.opportunities.datePosted")}</p><p className="mt-1">{t(opportunity.postedKey)}</p></div>
              </div>
              <div className="grid gap-2.5 pt-1">
                <Link to="/artisan/opportunities/$opportunityId/apply" params={{ opportunityId }} data-testid="link-apply-opportunity-details" className="flex items-center justify-center gap-2 rounded-2xl bg-foreground px-3 py-3 text-[12px] font-extrabold text-background">
                  {t("artisan.opportunities.apply")}
                </Link>
                <button type="button" onClick={() => {
                  setContacted(true);
                  window.location.href = `tel:${opportunity.phone}`;
                }} data-testid="button-contact-opportunity-details" className="flex items-center justify-center gap-2 rounded-2xl border border-border px-3 py-3 text-[12px] font-extrabold text-foreground">
                  <MessageCircle className="size-3.5" />{t("artisan.opportunities.contact")}
                </button>
              </div>
              {contacted && <p role="status" className="rounded-2xl bg-surface px-3.5 py-3 text-center text-[11.5px] font-bold text-secondary-foreground">{t("artisan.opportunities.contactConfirmation")}</p>}
            </div>
          </Surface>
        </div>
      </main>
      <ArtisanNav active="opportunities" />
    </div>
  );
}

export function ArtisanOpportunityApplicationScreen({ opportunityId }: { opportunityId: string }) {
  const { t, dir } = useI18n();
  const { action } = useQworxState();
  const [applicantName, setApplicantName] = useState(() => readArtisanProfile().name);
  const [applicantSpecialty, setApplicantSpecialty] = useState<ArtisanSpecialty>(() => {
    const profile = readArtisanProfile();
    return readSpecialties()[0] ?? profile.specialties[0] ?? "upholstery";
  });
  const [message, setMessage] = useState("");
  const [workSampleId, setWorkSampleId] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const opportunity = opportunities.find((item) => item.id === opportunityId);
  const selectedWorkSample = portfolioItems.find((work) => work.id === workSampleId);

  if (!opportunity) {
    return (
      <div dir={dir} className="min-h-screen bg-background">
        <ArtisanHeader title={t("artisan.opportunities.applyTitle")} backTo="/artisan/opportunities" />
        <main className="mx-auto max-w-md px-5">
          <Surface className="px-5 py-8 text-center">
            <p className="text-[13px] font-extrabold text-foreground">{t("artisan.opportunities.noResults")}</p>
            <Link to="/artisan/opportunities" className="mt-4 inline-flex text-[12px] font-extrabold text-foreground">{t("artisan.opportunities.backToList")}</Link>
          </Surface>
        </main>
      </div>
    );
  }

  const submitApplication = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitError("");
    try {
      await action.mutateAsync({
        data: {
          action: "apply",
          data: { opportunityId, applicantName, specialty: applicantSpecialty, message },
        },
      });
      const applied = readAppliedOpportunities();
      if (!applied.includes(opportunityId)) saveAppliedOpportunities([...applied, opportunityId]);
      setSubmitted(true);
    } catch {
      setSubmitError("تعذر إرسال الطلب. تأكد من تسجيل الدخول والاتصال.");
    }
  };

  return (
    <div dir={dir} className="min-h-screen bg-background pb-10">
      <main className="mx-auto max-w-md">
        <ArtisanHeader title={t("artisan.opportunities.applyTitle")} backOpportunityId={opportunityId} />
        <div className="space-y-4 px-5">
          <Surface className="flex items-center gap-3 p-4">
            <img src={opportunity.image} alt={t(opportunity.workshopKey)} className="size-12 shrink-0 rounded-2xl object-cover" />
            <div className="min-w-0">
              <p className="truncate text-[13px] font-extrabold text-foreground">{t(opportunity.titleKey)}</p>
              <p className="mt-1 text-[11.5px] text-muted-foreground">{t(opportunity.workshopKey)} · {t(opportunity.locationKey)}</p>
            </div>
          </Surface>

          {submitted ? (
            <Surface className="px-5 py-8 text-center">
              <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-surface text-foreground"><Check className="size-6" /></span>
              <p role="status" data-testid="text-application-success" className="mt-4 text-[16px] font-extrabold text-foreground">{t("artisan.opportunities.applicationSuccess")}</p>
              <p className="mt-2 text-[12px] leading-relaxed text-muted-foreground">{t("artisan.opportunities.applicationSentFor")} {t(opportunity.workshopKey)}.</p>
              <div className="mt-6 grid gap-2">
                <Link to="/artisan/opportunities/$opportunityId" params={{ opportunityId }} className="rounded-2xl border border-border px-4 py-3 text-[12px] font-extrabold text-foreground">
                  {t("artisan.opportunities.backToDetails")}
                </Link>
                <Link to="/artisan/opportunities" className="rounded-2xl bg-foreground px-4 py-3 text-[12px] font-extrabold text-background">
                  {t("artisan.opportunities.backToList")}
                </Link>
              </div>
            </Surface>
          ) : (
            <Surface className="p-5">
              <div className="mb-5">
                <h2 className="text-[16px] font-extrabold text-foreground">{t("artisan.opportunities.applyTitle")}</h2>
                <p className="mt-1 text-[12px] leading-relaxed text-muted-foreground">{t("artisan.opportunities.applicationSentFor")} {t(opportunity.workshopKey)}</p>
              </div>
              <form onSubmit={submitApplication} className="space-y-4">
                <label className="grid gap-1.5">
                  <span className="text-[11px] font-extrabold text-foreground">{t("artisan.opportunities.applicantName")}</span>
                  <input required maxLength={80} value={applicantName} onChange={(event) => setApplicantName(event.target.value)} data-testid="input-application-name" className="h-11 rounded-xl border border-border bg-background px-3 text-[13px] text-foreground outline-none focus:border-foreground" />
                </label>
                <label className="grid gap-1.5">
                  <span className="text-[11px] font-extrabold text-foreground">{t("artisan.opportunities.applicantSpecialty")}</span>
                  <select required value={applicantSpecialty} onChange={(event) => setApplicantSpecialty(event.target.value as ArtisanSpecialty)} data-testid="select-application-specialty" className="h-11 rounded-xl border border-border bg-background px-3 text-[13px] font-semibold text-foreground outline-none focus:border-foreground">
                    <option value="" disabled>{t("artisan.opportunities.selectSpecialty")}</option>
                    {specialtyOptions.map((specialty) => <option key={specialty.id} value={specialty.id}>{t(specialty.labelKey)}</option>)}
                  </select>
                </label>
                <label className="grid gap-1.5">
                  <span className="text-[11px] font-extrabold text-foreground">{t("artisan.opportunities.applicationMessage")}</span>
                  <textarea required minLength={5} maxLength={240} rows={4} value={message} onChange={(event) => setMessage(event.target.value)} placeholder={t("artisan.opportunities.applicationMessagePlaceholder")} data-testid="textarea-application-message" className="resize-none rounded-xl border border-border bg-background px-3 py-2.5 text-[13px] leading-relaxed text-foreground outline-none placeholder:text-muted-foreground focus:border-foreground" />
                </label>
                <label className="grid gap-1.5">
                  <span className="text-[11px] font-extrabold text-foreground">{t("artisan.opportunities.workSample")}</span>
                  <select value={workSampleId} onChange={(event) => setWorkSampleId(event.target.value)} data-testid="select-application-work-sample" className="h-11 rounded-xl border border-border bg-background px-3 text-[13px] font-semibold text-foreground outline-none focus:border-foreground">
                    <option value="">{t("artisan.opportunities.chooseWorkSample")}</option>
                    {portfolioItems.map((work) => <option key={work.id} value={work.id}>{t(work.titleKey)}</option>)}
                  </select>
                  {selectedWorkSample && <p className="text-[11px] leading-relaxed text-muted-foreground">{t(selectedWorkSample.descriptionKey)}</p>}
                </label>
                <button type="submit" data-testid="button-send-application" className="mt-2 flex w-full items-center justify-center gap-2 rounded-2xl bg-foreground px-4 py-3.5 text-[12px] font-extrabold text-background">
                  {action.isPending ? "جارٍ الإرسال…" : t("artisan.opportunities.sendApplication")}
                </button>
                {submitError && <p role="alert" className="text-center text-xs text-destructive">{submitError}</p>}
                <p className="text-center text-[10.5px] leading-relaxed text-muted-foreground">{t("artisan.opportunities.applyConfirmation")}</p>
              </form>
            </Surface>
          )}
        </div>
      </main>
    </div>
  );
}

export function ArtisanConnectionsScreen() {
  const { t, dir } = useI18n();
  const [messageReadyFor, setMessageReadyFor] = useState<string | null>(null);
  const [profileOpenFor, setProfileOpenFor] = useState<string | null>(null);
  return (
    <div dir={dir} className="min-h-screen bg-background pb-28">
      <main className="mx-auto max-w-md">
        <ArtisanHeader title={t("artisan.connections.title")} />
        <div className="px-5">
          <p className="text-[13px] leading-relaxed text-muted-foreground">{t("artisan.connections.subtitle")}</p>
          <div className="mt-5 space-y-2.5">
            {artisanConnections.map((connection) => {
              const profileOpen = profileOpenFor === connection.id;
              const messageReady = messageReadyFor === connection.id;
              return (
                <Surface key={connection.id} className="overflow-hidden p-4">
                  <div className="flex items-start gap-3">
                    <img src={connection.image} alt="" className="size-14 shrink-0 rounded-2xl object-cover" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h2 className="text-[13px] font-extrabold text-foreground">{t(connection.nameKey)}</h2>
                        <span className="rounded-full bg-surface px-2 py-1 text-[9px] font-bold text-muted-foreground">{t(connection.kindKey)}</span>
                      </div>
                      <p className="mt-1.5 text-[11.5px] font-semibold text-secondary-foreground">{t(connection.professionKey)} · {t(connection.specialtyKey)}</p>
                      <p className="mt-1 flex items-center gap-1 text-[11px] text-muted-foreground"><MapPin className="size-3" />{t(connection.cityKey)}</p>
                      <span className="mt-2 inline-flex rounded-full border border-border px-2.5 py-1 text-[9.5px] font-semibold text-muted-foreground">{t(connection.relationshipKey)}</span>
                    </div>
                  </div>
                  {profileOpen && <p className="mt-3 rounded-2xl bg-surface px-3.5 py-3 text-[11.5px] leading-relaxed text-secondary-foreground">{t(connection.descriptionKey)}</p>}
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <button type="button" onClick={() => setMessageReadyFor(messageReady ? null : connection.id)} data-testid={`button-message-connection-${connection.id}`} className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-foreground px-3 py-2.5 text-[11px] font-bold text-background">
                      <MessageCircle className="size-3.5" />{t("artisan.connections.message")}
                    </button>
                    <button type="button" onClick={() => setProfileOpenFor(profileOpen ? null : connection.id)} data-testid={`button-view-connection-${connection.id}`} aria-expanded={profileOpen} className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-border px-3 py-2.5 text-[11px] font-bold text-foreground">
                      <UserRound className="size-3.5" />{t(profileOpen ? "artisan.connections.hideProfile" : "artisan.connections.view")}
                    </button>
                  </div>
                  {messageReady && <p role="status" className="mt-2.5 text-center text-[11px] font-semibold text-muted-foreground">{t("artisan.connections.messageReady", { name: t(connection.nameKey) })}</p>}
                </Surface>
              );
            })}
          </div>
          <Link to="/" data-testid="link-artisan-feed" className="mt-6 flex items-center justify-between rounded-2xl border border-border bg-card px-4 py-4">
            <span className="flex items-center gap-3"><MessageCircle className="size-[18px] text-foreground" /><span className="text-[13px] font-bold text-foreground">{t("artisan.connections.feedLink")}</span></span>
            <ChevronRight className="size-4 text-muted-foreground rtl:rotate-180" />
          </Link>
        </div>
      </main>
      <ArtisanNav active="connections" />
    </div>
  );
}