import { createFileRoute, Link } from "@tanstack/react-router";
import { Bookmark, MessageCircle, Search, UserRound } from "lucide-react";
import { useMemo, useState } from "react";

import { QworxBottomNav } from "@/components/QworxBottomNav";
import { profileImageUrl } from "@/components/ProfileEditor";
import { useI18n } from "@/lib/i18n";
import { useProfession, searchSuggestions } from "@/lib/profession";
import { useQworxState, type QworxDirectoryProfile } from "@/lib/qworx";

export const Route = createFileRoute("/search")({
  head: () => ({ meta: [{ title: "البحث — Qworx" }] }),
  component: SearchPage,
});

const roleLabels: Record<string, string> = {
  supplier: "مورد",
  worker: "حرفي",
  customer: "زبون",
  showroom: "معرض",
};

function SearchPage() {
  const { dir, t } = useI18n();
  const { profession } = useProfession();
  const { state, action } = useQworxState();
  const [query, setQuery] = useState("");
  const [savingId, setSavingId] = useState<string | null>(null);
  const savedIds = new Set((state?.savedProfiles ?? []).map((profile) => profile.id));
  const normalizedQuery = query.trim().toLocaleLowerCase();

  const profiles = useMemo(() => (state?.profileDirectory ?? []).filter((profile) =>
    !normalizedQuery ||
    `${profile.name} ${profile.city} ${profile.bio} ${roleLabels[profile.role] ?? profile.role}`
      .toLocaleLowerCase().includes(normalizedQuery),
  ), [normalizedQuery, state?.profileDirectory]);

  const posts = useMemo(() => (state?.feedPosts ?? []).filter((post) =>
    !normalizedQuery || `${post.authorName} ${post.caption}`.toLocaleLowerCase().includes(normalizedQuery),
  ), [normalizedQuery, state?.feedPosts]);

  const toggleSaved = async (profile: QworxDirectoryProfile) => {
    setSavingId(profile.id);
    try {
      await action.mutateAsync({ data: { action: "toggleSavedProfile", data: { profileId: profile.id } } });
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div dir={dir} className="min-h-screen bg-background pb-24">
      <main className="mx-auto max-w-md px-5 pb-8 pt-5">
        <h1 className="text-xl font-extrabold">البحث</h1>
        <label className="mt-4 flex h-12 items-center gap-2 rounded-2xl border border-border bg-card px-3">
          <Search className="size-4 text-muted-foreground" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="ابحث عن أشخاص أو منشورات"
            aria-label="ابحث عن أشخاص أو منشورات"
            className="min-w-0 flex-1 bg-transparent text-sm outline-none"
          />
        </label>
        {!query && profession ? (
          <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
            {searchSuggestions[profession].map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                onClick={() => setQuery(t(suggestion))}
                className="shrink-0 rounded-full bg-surface px-3 py-2 text-xs font-semibold"
              >
                {t(suggestion)}
              </button>
            ))}
          </div>
        ) : null}

        <section className="mt-6">
          <h2 className="text-sm font-extrabold">الحسابات</h2>
          {profiles.length ? (
            <div className="mt-3 space-y-2">
              {profiles.map((profile) => (
                <article key={profile.id} className="flex items-center gap-3 rounded-2xl border border-border bg-card p-3">
                  {profile.avatarUrl ? (
                    <img src={profileImageUrl(profile.avatarUrl)} alt="" className="size-11 rounded-full object-cover" />
                  ) : (
                    <span className="flex size-11 items-center justify-center rounded-full bg-surface"><UserRound className="size-5" /></span>
                  )}
                  <Link to="/messages" search={{ profileId: profile.id }} className="min-w-0 flex-1">
                    <strong className="block truncate text-sm">{profile.name}</strong>
                    <span className="text-xs text-muted-foreground">{roleLabels[profile.role] ?? profile.role}{profile.city ? ` · ${profile.city}` : ""}</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => void toggleSaved(profile)}
                    disabled={savingId === profile.id}
                    aria-label={savedIds.has(profile.id) ? "إزالة من المحفوظين" : "حفظ الحساب"}
                    aria-pressed={savedIds.has(profile.id)}
                    className={`flex size-9 items-center justify-center rounded-full ${savedIds.has(profile.id) ? "bg-amber-100 text-amber-900" : "bg-surface"}`}
                  >
                    <Bookmark className={`size-4 ${savedIds.has(profile.id) ? "fill-current" : ""}`} />
                  </button>
                  <Link to="/messages" search={{ profileId: profile.id }} aria-label={`مراسلة ${profile.name}`} className="flex size-9 items-center justify-center rounded-full bg-surface">
                    <MessageCircle className="size-4" />
                  </Link>
                </article>
              ))}
            </div>
          ) : <p className="mt-3 text-sm text-muted-foreground">{query ? "لا توجد حسابات مطابقة." : "لا توجد حسابات للبحث حالياً."}</p>}
        </section>

        {normalizedQuery ? (
          <section className="mt-7">
            <h2 className="text-sm font-extrabold">المنشورات</h2>
            {posts.length ? (
              <div className="mt-3 space-y-2">
                {posts.map((post) => (
                  <Link key={post.id} to="/posts/$postId" params={{ postId: post.id }} className="block rounded-2xl border border-border bg-card p-3">
                    <strong className="text-xs">{post.authorName}</strong>
                    <p className="mt-1 line-clamp-3 text-sm text-secondary-foreground">{post.caption}</p>
                  </Link>
                ))}
              </div>
            ) : <p className="mt-3 text-sm text-muted-foreground">لا توجد منشورات مطابقة.</p>}
          </section>
        ) : null}
      </main>
      <QworxBottomNav active="home" />
    </div>
  );
}
