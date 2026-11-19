import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, ExternalLink, MapPin, Phone } from "lucide-react";

import { QworxBottomNav } from "@/components/QworxBottomNav";
import { profileImageUrl } from "@/components/ProfileEditor";
import { ConnectedPostCard } from "@/components/QworxPostCard";
import { useI18n } from "@/lib/i18n";
import { useQworxState } from "@/lib/qworx";

export const Route = createFileRoute("/profiles/$profileId")({
  validateSearch: (search: Record<string, unknown>): { role?: string } =>
    typeof search["role"] === "string" ? { role: search["role"] } : {},
  component: PublicProfile,
});

function PublicProfile() {
  const { profileId } = Route.useParams();
  const { role } = Route.useSearch();
  const { dir } = useI18n();
  const { state, isLoading, isError } = useQworxState(
    profileId,
    role ? { authorRole: role } : undefined,
  );
  const profile = state?.profile;

  if (isLoading) {
    return (
      <main
        dir={dir}
        className="mx-auto min-h-screen max-w-md p-8 text-center text-sm text-muted-foreground"
      >
        جارٍ تحميل الملف…
      </main>
    );
  }

  if (isError || !profile) {
    return (
      <main dir={dir} className="mx-auto min-h-screen max-w-md p-8 text-center">
        <p role="alert" className="text-sm text-muted-foreground">
          تعذر العثور على هذا الحساب.
        </p>
        <Link to="/" className="mt-4 inline-flex items-center gap-2 text-sm font-bold">
          <ArrowRight className="size-4 rtl:rotate-180" /> الرئيسية
        </Link>
      </main>
    );
  }

  const posts = state?.posts ?? [];
  const avatar = profileImageUrl(profile.avatarUrl);
  const cover = profileImageUrl(profile.coverUrl);
  const roleLabel =
    profile.role === "worker"
      ? "حرفي"
      : profile.role === "workshopOwner"
        ? "صاحب ورشة"
        : profile.role === "supplier"
          ? "مورد"
          : profile.role;

  return (
    <main dir={dir} className="mx-auto min-h-screen max-w-2xl bg-background pb-24">
      <header className="border-b border-border">
        <div className="relative h-36 bg-surface">
          {cover ? <img src={cover} alt="" className="size-full object-cover" /> : null}
          <Link
            to="/"
            aria-label="العودة إلى الرئيسية"
            className="absolute start-4 top-4 flex size-10 items-center justify-center rounded-full bg-background/90"
          >
            <ArrowRight className="size-4 rtl:rotate-180" />
          </Link>
        </div>
        <div className="flex items-end gap-4 px-4 pb-4">
          <img
            src={avatar || "/favicon.ico"}
            alt={profile.name}
            className="-mt-10 size-20 shrink-0 rounded-full border-4 border-background object-cover"
          />
          <div className="min-w-0 flex-1 pb-1">
            <h1 className="truncate text-xl font-extrabold">{profile.name}</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {roleLabel}
              {profile.specialties.length ? ` · ${profile.specialties.join(" · ")}` : ""}
            </p>
          </div>
        </div>
        {profile.bio ? (
          <p className="px-4 pb-3 text-sm leading-relaxed text-secondary-foreground">
            {profile.bio}
          </p>
        ) : null}
        <div className="flex flex-wrap items-center gap-4 px-4 pb-4 text-xs text-muted-foreground">
          {profile.city ? (
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="size-3.5" />
              {profile.city}
            </span>
          ) : null}
          {profile.phone ? (
            <a
              href={`tel:${profile.phone.replace(/\s/g, "")}`}
              className="inline-flex items-center gap-1.5 font-semibold text-foreground"
            >
              <Phone className="size-3.5" />
              {profile.phone}
            </a>
          ) : null}
          {profile.socialLinks
            ? Object.entries(profile.socialLinks)
                .filter(([, url]) => url)
                .map(([platform, url]) => (
                  <a
                    key={platform}
                    href={url}
                    target="_blank"
                    rel="noreferrer"
                    data-testid={`link-public-profile-social-${platform}`}
                    className="inline-flex items-center gap-1.5 font-semibold text-foreground"
                  >
                    <ExternalLink className="size-3.5" />
                    {platform === "website" ? "الموقع" : platform}
                  </a>
                ))
            : null}
        </div>
      </header>

      <section aria-label="منشورات الحساب">
        {posts.map((post) => (
          <ConnectedPostCard key={post.id} post={post} />
        ))}
        {!posts.length ? (
          <p className="px-4 py-10 text-center text-sm text-muted-foreground">
            لا توجد منشورات بعد.
          </p>
        ) : null}
      </section>
      <QworxBottomNav active="profile" />
    </main>
  );
}
