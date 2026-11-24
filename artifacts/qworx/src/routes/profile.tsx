import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Bookmark, ImagePlus, Plus, Settings, Star, UserCog, Wrench } from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent } from "react";

import { LanguageSelector, ScreenHeader } from "@/components/LanguageSelector";
import { useI18n, type TranslationKey } from "@/lib/i18n";
import { professions, useProfession } from "@/lib/profession";
import coverImage from "@/assets/feed-workshop-sofa.jpg";
import workshopAvatar from "@/assets/avatar-nour.jpg";
import showroomImage from "@/assets/feed-showroom.jpg";
import woodImage from "@/assets/mat-wood.jpg";
import customImage from "@/assets/feed-worker-sofa.jpg";
import { ProfileEditor, ProfileImageQuickEdit, profileImageUrl } from "@/components/ProfileEditor";
import { useQworxState } from "@/lib/qworx";
import { ConnectedPostCard } from "@/components/QworxPostCard";
import { QworxBottomNav } from "@/components/QworxBottomNav";
import { FeedComposer } from "@/components/ProfessionalFeed";

type WorkshopWork = {
  id: string;
  title: string;
  titleKey?: TranslationKey;
  category: string;
  categoryKey?: TranslationKey;
  image: string;
};

const workshopWorks: WorkshopWork[] = [
  {
    id: "work-sofa",
    title: "",
    titleKey: "workshop.gallery.sampleSofa",
    category: "",
    categoryKey: "workshop.gallery.sofas",
    image: coverImage,
  },
  {
    id: "work-bedroom",
    title: "",
    titleKey: "workshop.gallery.sampleBedroom",
    category: "",
    categoryKey: "workshop.gallery.bedrooms",
    image: showroomImage,
  },
  {
    id: "work-kitchen",
    title: "",
    titleKey: "workshop.gallery.sampleKitchen",
    category: "",
    categoryKey: "workshop.gallery.kitchens",
    image: woodImage,
  },
  {
    id: "work-custom",
    title: "",
    titleKey: "workshop.gallery.sampleCustom",
    category: "",
    categoryKey: "workshop.gallery.custom",
    image: customImage,
  },
];
const workshopWorkStorageKey = "qworx.workshop.profile.works.v1";

function OwnerStars() {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label="4.8 stars">
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          className={`size-3.5 ${star < 5 ? "fill-rating text-rating" : "fill-rating/70 text-rating"}`}
        />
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
  const { t, dir } = useI18n();
  const [tab, setTab] = useState<"posts" | "gallery">("posts");
  const [works, setWorks] = useState<WorkshopWork[]>(workshopWorks);
  const [category, setCategory] = useState("");
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState("");
  const [newCategory, setNewCategory] = useState("");
  const [image, setImage] = useState("");
  const [storageError, setStorageError] = useState(false);
  const { state } = useQworxState();
  const profile = state?.profile;
  const ownerPosts =
    state?.feedPosts?.filter(
      (post) => post.workerId === profile?.id && post.authorRole === "workshopOwner",
    ) ?? [];

  useEffect(() => setWorks(readWorkshopWorks()), []);

  const categories = useMemo(
    () => [
      ...new Set(
        works
          .map((work) => (work.categoryKey ? t(work.categoryKey) : work.category))
          .filter(Boolean),
      ),
    ],
    [works, t],
  );
  const visibleWorks = category
    ? works.filter((work) => (work.categoryKey ? t(work.categoryKey) : work.category) === category)
    : works;

  const submitWork = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!title.trim() || !newCategory.trim() || !image) return;
    const next = [
      { id: `work-${Date.now()}`, title: title.trim(), category: newCategory.trim(), image },
      ...works,
    ];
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
    <div dir={dir} className="min-h-screen bg-background pb-28">
      <main className="mx-auto max-w-2xl">
        <section aria-label="الملف الشخصي للورشة" className="relative">
          <div className="relative h-[44svh] min-h-[300px] max-h-[470px] bg-surface">
            <img
              src={profileImageUrl(profile?.coverUrl) || coverImage}
              alt=""
              className="size-full object-cover"
              data-testid="img-profile-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-transparent to-black/15" />
            <div className="absolute right-4 top-4 z-10">
              <ProfileEditor triggerStyle="icon" />
            </div>
            <div className="absolute bottom-4 right-4 z-10">
              <ProfileImageQuickEdit kind="cover" />
            </div>
          </div>
          <div className="relative px-5 pb-5">
            <div className="relative mx-auto -mt-[68px] w-fit">
              <img
                src={profileImageUrl(profile?.avatarUrl) || workshopAvatar}
                alt={profile?.name || t("workshop.name")}
                className="size-32 rounded-full border-[6px] border-background bg-card object-cover shadow-lg"
                data-testid="img-profile-avatar"
              />
              <div className="absolute bottom-1 left-1 z-10">
                <ProfileImageQuickEdit kind="avatar" />
              </div>
            </div>
            <div className="mt-3 text-center">
              <h1
                className="text-2xl font-extrabold tracking-tight text-foreground"
                data-testid="text-profile-name"
              >
                {profile?.name || t("workshop.name")}
              </h1>
              {profile?.bio ? (
                <p
                  className="mx-auto mt-2 max-w-xl text-sm leading-6 text-secondary-foreground"
                  data-testid="text-profile-bio"
                >
                  {profile.bio}
                </p>
              ) : null}
              <div className="mt-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                {profile?.city ? <span data-testid="text-profile-city">{profile.city}</span> : null}
                {profile?.phone ? (
                  <a
                    href={`tel:${profile.phone.replace(/\\s/g, "")}`}
                    data-testid="link-profile-phone"
                  >
                    {profile.phone}
                  </a>
                ) : null}
                <span className="inline-flex items-center gap-2 font-semibold text-foreground">
                  <span>4.8</span>
                  <OwnerStars />
                </span>
              </div>
              {profile?.socialLinks &&
              Object.entries(profile.socialLinks).some(([, value]) => value) ? (
                <div
                  className="mt-3 flex flex-wrap justify-center gap-2"
                  aria-label="روابط التواصل"
                >
                  {Object.entries(profile.socialLinks)
                    .filter(([, value]) => value)
                    .map(([platform, url]) => (
                      <a
                        key={platform}
                        href={url}
                        target="_blank"
                        rel="noreferrer"
                        data-testid={`link-profile-social-${platform}`}
                        className="rounded-full border border-border bg-card px-3 py-1.5 text-[11px] font-semibold capitalize text-secondary-foreground transition hover:border-primary hover:text-foreground"
                      >
                        {platform === "website" ? "الموقع" : platform}
                      </a>
                    ))}
                </div>
              ) : null}
            </div>
          </div>
        </section>

        <div className="space-y-3 px-5">
          <Link
            to="/management"
            data-testid="link-manage-workshop"
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#8f542f] px-4 py-4 text-[15px] font-extrabold text-white shadow-[0_8px_20px_rgba(111,61,34,0.2)] transition hover:bg-[#754226] active:scale-[0.99]"
          >
            <Wrench className="size-4" />
            إدارة الورشة
          </Link>
          <Link
            to="/suppliers/favorites"
            data-testid="link-saved-suppliers"
            className="flex w-full items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3 text-[13px] font-bold text-foreground"
          >
            <Bookmark className="size-4 text-muted-foreground" />
            {t("supplier.savedSuppliers")}
          </Link>

          <div className="mt-5 grid grid-cols-2 rounded-2xl bg-surface p-1">
            {(["posts", "gallery"] as const).map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setTab(item)}
                aria-pressed={tab === item}
                className={`rounded-xl px-3 py-3 text-[13px] font-bold ${tab === item ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"}`}
              >
                {t(item === "posts" ? "workshop.profile.posts" : "workshop.profile.gallery")}
              </button>
            ))}
          </div>

          {tab === "posts" ? (
            <section className="mt-4 space-y-4" data-testid="section-profile-posts">
              <FeedComposer />
              {ownerPosts.length ? (
                ownerPosts.map((post) => <ConnectedPostCard key={post.id} post={post} />)
              ) : (
                <p className="py-4 text-center text-[13px] text-muted-foreground">
                  {t("supplier.noPosts")}
                </p>
              )}
            </section>
          ) : (
            <section className="mt-4">
              <div className="flex gap-2 overflow-x-auto pb-2">
                {["", ...categories].map((item) => (
                  <button
                    key={item || "all"}
                    type="button"
                    onClick={() => setCategory(item)}
                    aria-pressed={category === item}
                    className={`shrink-0 rounded-full px-4 py-2 text-[12px] font-semibold ${category === item ? "bg-foreground text-background" : "bg-surface text-secondary-foreground"}`}
                  >
                    {item || t("supplier.category.all")}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setAdding((value) => !value)}
                className="mt-2 flex w-full items-center justify-center gap-2 rounded-2xl bg-foreground px-4 py-3 text-[13px] font-bold text-background"
              >
                <Plus className="size-4" />
                {t("workshop.profile.addWork")}
              </button>
              {adding ? (
                <form
                  onSubmit={submitWork}
                  className="mt-3 space-y-3 rounded-2xl border border-border bg-card p-4"
                >
                  <input
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                    placeholder={t("workshop.profile.workTitle")}
                    className="h-11 w-full rounded-xl border border-border bg-background px-3 text-[13px]"
                    required
                  />
                  <input
                    value={newCategory}
                    onChange={(event) => setNewCategory(event.target.value)}
                    placeholder={t("workshop.profile.category")}
                    className="h-11 w-full rounded-xl border border-border bg-background px-3 text-[13px]"
                    required
                  />
                  <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-border px-3 py-3 text-[12px] font-semibold text-secondary-foreground">
                    <ImagePlus className="size-4" />
                    {t("workshop.profile.image")}
                    <input
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      onChange={(event) => {
                        const file = event.currentTarget.files?.[0];
                        if (!file) return;
                        const reader = new FileReader();
                        reader.onload = () =>
                          setImage(typeof reader.result === "string" ? reader.result : "");
                        reader.readAsDataURL(file);
                      }}
                    />
                  </label>
                  {image ? (
                    <img
                      src={image}
                      alt=""
                      className="aspect-video w-full rounded-xl object-cover"
                    />
                  ) : null}
                  {storageError ? (
                    <p role="alert" className="text-[12px] text-destructive">
                      {t("workshop.profile.storageError")}
                    </p>
                  ) : null}
                  <button
                    type="submit"
                    className="w-full rounded-xl bg-foreground py-3 text-[13px] font-bold text-background"
                  >
                    {t("workshop.profile.publish")}
                  </button>
                </form>
              ) : null}
              <div className="mt-4 grid grid-cols-2 gap-3">
                {visibleWorks.map((work) => (
                  <article
                    key={work.id}
                    className="overflow-hidden rounded-2xl bg-card"
                    style={{ boxShadow: "var(--shadow-soft)" }}
                  >
                    <img
                      src={work.image}
                      alt={work.title || (work.titleKey ? t(work.titleKey) : "")}
                      className="aspect-square w-full object-cover"
                    />
                    <div className="p-3">
                      <p className="truncate text-[13px] font-bold text-foreground">
                        {work.titleKey ? t(work.titleKey) : work.title}
                      </p>
                      <p className="mt-1 truncate text-[11px] text-muted-foreground">
                        {work.categoryKey ? t(work.categoryKey) : work.category}
                      </p>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          )}
        </div>
      </main>
      <QworxBottomNav active="profile" />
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
      <div className="min-h-screen bg-background pb-28">
        <div className="mx-auto max-w-md">
          <ScreenHeader title={t("profile.title")} backTo="/" />
          <main className="space-y-6 px-6">
            <section className="rounded-3xl border border-border bg-card p-5 shadow-sm">
              {state?.profile?.coverUrl ? (
                <img
                  src={profileImageUrl(state.profile.coverUrl)}
                  alt=""
                  className="mb-4 h-24 w-full rounded-2xl object-cover"
                />
              ) : null}
              {state?.profile?.avatarUrl ? (
                <img
                  src={profileImageUrl(state.profile.avatarUrl)}
                  alt=""
                  className="size-16 rounded-2xl object-cover"
                />
              ) : null}
              <p className="mt-2 text-[17px] font-bold text-foreground">
                {state?.profile?.name || t("workshop.name")}
              </p>
              <p className="mt-1 text-[13px] text-muted-foreground">
                {current ? `${current.emoji} ${t(current.titleKey)}` : t("profile.account")}
              </p>
              {state?.profile?.bio ? (
                <p className="mt-2 text-[12px] leading-relaxed text-secondary-foreground">
                  {state.profile.bio}
                </p>
              ) : null}
              {state?.profile?.city ? (
                <p className="mt-1 text-[12px] text-muted-foreground">{state.profile.city}</p>
              ) : null}
              {state?.profile?.phone ? (
                <p className="mt-1 text-[12px] text-muted-foreground">{state.profile.phone}</p>
              ) : null}
            </section>
            <ProfileEditor />
            <section className="grid gap-2">
              <Link
                to="/suppliers/favorites"
                data-testid="link-account-saved-suppliers"
                className="flex min-h-14 items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3 text-[13px] font-bold text-foreground"
              >
                <Bookmark className="size-4 text-muted-foreground" />
                {t("supplier.savedSuppliers")}
              </Link>
              {state?.profile?.role === "supplier" ? (
                <Link
                  to="/suppliers/$supplierId"
                  params={{ supplierId: state.profile.id }}
                  data-testid="link-account-public-supplier-profile"
                  className="flex min-h-14 items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3 text-[13px] font-bold text-foreground"
                >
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
            <Link
              to="/onboarding"
              search={{ changeProfession: true }}
              className="flex items-center gap-3 rounded-3xl border border-border bg-card px-5 py-4 shadow-sm"
            >
              <UserCog className="size-[18px] text-muted-foreground" />
              <span className="text-[15px] font-semibold text-foreground">
                {t("profession.change")}
              </span>
            </Link>
            <Link
              to="/settings"
              className="flex items-center gap-3 rounded-3xl border border-border bg-card px-5 py-4 shadow-sm"
            >
              <Settings className="size-[18px] text-muted-foreground" />
              <span className="text-[15px] font-semibold text-foreground">
                {t("profile.settings")}
              </span>
            </Link>
          </main>
        </div>
        <QworxBottomNav active="profile" />
      </div>
    );
  }

  return <OwnerWorkshopProfile />;
}
