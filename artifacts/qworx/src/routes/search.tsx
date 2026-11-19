import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  ArrowLeft,
  ArrowRight,
  Clock3,
  MapPin,
  MoreHorizontal,
  Search,
  Trash2,
  UserRoundPlus,
  UserRoundCheck,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { QworxBottomNav } from "@/components/QworxBottomNav";
import { profileImageUrl } from "@/components/ProfileEditor";
import { useI18n } from "@/lib/i18n";
import { useProfession, searchSuggestions } from "@/lib/profession";
import { useQworxState, type QworxDirectoryProfile, type QworxState } from "@/lib/qworx";

export const Route = createFileRoute("/search")({
  head: () => ({ meta: [{ title: "البحث — Qworx" }] }),
  component: SearchPage,
});

const HISTORY_KEY = "qworx.search.history.v1";
const MAX_HISTORY = 12;
const EMPTY_PROFILES: QworxDirectoryProfile[] = [];
const EMPTY_FEED_POSTS: NonNullable<QworxState["feedPosts"]> = [];

type HistoryEntry =
  | { type: "query"; key: string; query: string }
  | {
      type: "profile";
      key: string;
      id: string;
      name: string;
      role: string;
      city: string;
      avatarUrl: string;
    };

function parseHistory(value: string | null): HistoryEntry[] {
  if (!value) return [];
  try {
    const parsed: unknown = JSON.parse(value);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is Record<string, unknown> => !!item && typeof item === "object")
      .flatMap((item): HistoryEntry[] => {
        if (item["type"] === "query" && typeof item["query"] === "string" && item["query"].trim()) {
          const query = item["query"].trim();
          return [{ type: "query", key: `query:${query.toLocaleLowerCase()}`, query }];
        }
        if (
          item["type"] === "profile" &&
          typeof item["id"] === "string" &&
          typeof item["name"] === "string"
        ) {
          const id = item["id"];
          return [
            {
              type: "profile",
              key: `profile:${id}`,
              id,
              name: item["name"],
              role: typeof item["role"] === "string" ? item["role"] : "",
              city: typeof item["city"] === "string" ? item["city"] : "",
              avatarUrl: typeof item["avatarUrl"] === "string" ? item["avatarUrl"] : "",
            },
          ];
        }
        return [];
      })
      .slice(0, MAX_HISTORY);
  } catch {
    return [];
  }
}

function SearchPage() {
  const { dir, t } = useI18n();
  const { profession } = useProfession();
  const { state, action, isLoading, isError, refetch } = useQworxState();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [historyReady, setHistoryReady] = useState(false);
  const [showAllHistory, setShowAllHistory] = useState(false);
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [showAllSuggested, setShowAllSuggested] = useState(false);
  const [followingId, setFollowingId] = useState<string | null>(null);
  const [followOverrides, setFollowOverrides] = useState<Record<string, boolean>>({});
  const [followError, setFollowError] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const isRtl = dir === "rtl";
  const isFrench = !isRtl;
  const copy = isFrench
    ? {
        title: "Recherche",
        placeholder: "Personnes, métiers, lieux…",
        recent: "Recherches récentes",
        suggested: "À découvrir",
        viewAll: "Voir tout",
        viewLess: "Voir moins",
        accounts: "Comptes",
        posts: "Publications",
        noHistory: "Vos recherches récentes apparaîtront ici.",
        noSuggestions: "Aucun compte à suggérer pour le moment.",
        noAccounts: "Aucun compte correspondant.",
        noPosts: "Aucune publication correspondante.",
        loading: "Chargement des comptes et publications…",
        error: "Impossible de charger les résultats.",
        retry: "Réessayer",
        deleteHistory: "Supprimer cette recherche",
        openOptions: "Options de recherche",
        delete: "Supprimer",
        follow: "Suivre",
        following: "Suivi",
        unfollow: "Ne plus suivre",
        followFailed: "Impossible de modifier l’abonnement. Réessayez.",
        results: "résultats",
        searchAccounts: "Rechercher des comptes",
        searchPosts: "Rechercher des publications",
        back: "Retour",
      }
    : {
        title: "البحث",
        placeholder: "أشخاص، حرف، أماكن…",
        recent: "عمليات البحث الأخيرة",
        suggested: "حسابات مقترحة",
        viewAll: "عرض الكل",
        viewLess: "عرض أقل",
        accounts: "الحسابات",
        posts: "المنشورات",
        noHistory: "ستظهر عمليات البحث الأخيرة هنا.",
        noSuggestions: "لا توجد حسابات مقترحة حالياً.",
        noAccounts: "لا توجد حسابات مطابقة.",
        noPosts: "لا توجد منشورات مطابقة.",
        loading: "جارٍ تحميل الحسابات والمنشورات…",
        error: "تعذر تحميل نتائج البحث.",
        retry: "حاول مجدداً",
        deleteHistory: "حذف عملية البحث",
        openOptions: "خيارات البحث",
        delete: "حذف",
        follow: "متابعة",
        following: "متابَع",
        unfollow: "إلغاء المتابعة",
        followFailed: "تعذر تغيير حالة المتابعة. حاول مجدداً.",
        results: "نتيجة",
        searchAccounts: "ابحث عن الحسابات",
        searchPosts: "ابحث عن المنشورات",
        back: "العودة",
      };

  const profiles = state?.profileDirectory ?? EMPTY_PROFILES;
  const feedPosts = state?.feedPosts ?? EMPTY_FEED_POSTS;
  const followingIds = useMemo(
    () => new Set((state?.followingProfiles ?? []).map((profile) => profile.id)),
    [state?.followingProfiles],
  );
  const normalizedQuery = query.trim().toLocaleLowerCase();

  useEffect(() => {
    try {
      setHistory(parseHistory(window.localStorage.getItem(HISTORY_KEY)));
    } catch {
      setHistory([]);
    } finally {
      setHistoryReady(true);
    }
  }, []);

  useEffect(() => {
    if (!historyReady) return;
    try {
      window.localStorage.setItem(HISTORY_KEY, JSON.stringify(history.slice(0, MAX_HISTORY)));
    } catch {
      // Search remains usable when storage is unavailable or full.
    }
  }, [history, historyReady]);

  const matchingProfiles = useMemo(
    () =>
      profiles.filter((profile) => {
        const searchable = [
          profile.name,
          profile.role,
          roleLabel(profile.role, isFrench),
          profile.bio,
          profile.city,
        ]
          .join(" ")
          .toLocaleLowerCase();
        return !normalizedQuery || searchable.includes(normalizedQuery);
      }),
    [isFrench, normalizedQuery, profiles],
  );
  const matchingPosts = useMemo(
    () =>
      feedPosts.filter((post) => {
        const searchable = [post.authorName, post.caption, post.authorRole, post.authorCity]
          .join(" ")
          .toLocaleLowerCase();
        return normalizedQuery && searchable.includes(normalizedQuery);
      }),
    [feedPosts, normalizedQuery],
  );
  const allSuggestions = useMemo(
    () => profiles.filter((profile) => profile.id !== state?.profile?.id),
    [profiles, state?.profile?.id],
  );
  const suggestions = showAllSuggested ? allSuggestions : allSuggestions.slice(0, 10);
  const visibleHistory = showAllHistory ? history : history.slice(0, 5);

  const addHistory = (entry: HistoryEntry) => {
    setHistory((current) =>
      [entry, ...current.filter((item) => item.key !== entry.key)].slice(0, MAX_HISTORY),
    );
  };
  const saveCurrentQuery = () => {
    const value = query.trim();
    if (!value) return;
    addHistory({ type: "query", key: `query:${value.toLocaleLowerCase()}`, query: value });
  };
  const recordProfile = (profile: QworxDirectoryProfile) => {
    addHistory({
      type: "profile",
      key: `profile:${profile.id}`,
      id: profile.id,
      name: profile.name,
      role: profile.role,
      city: profile.city,
      avatarUrl: profile.avatarUrl,
    });
  };
  const toggleFollow = async (profile: QworxDirectoryProfile) => {
    const wasFollowing = followOverrides[profile.id] ?? followingIds.has(profile.id);
    setFollowingId(profile.id);
    setFollowOverrides((current) => ({ ...current, [profile.id]: !wasFollowing }));
    setFollowError(false);
    try {
      await action.mutateAsync({
        data: { action: "toggleProfileFollow", data: { profileId: profile.id } },
      });
      setFollowOverrides((current) => {
        const next = { ...current };
        delete next[profile.id];
        return next;
      });
    } catch {
      setFollowOverrides((current) => ({ ...current, [profile.id]: wasFollowing }));
      setFollowError(true);
    } finally {
      setFollowingId(null);
    }
  };
  const activateQuery = (value: string) => {
    setQuery(value);
    setOpenMenu(null);
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  const BackIcon = isRtl ? ArrowRight : ArrowLeft;

  return (
    <div dir={dir} className="min-h-[100dvh] bg-background pb-24">
      <main className="mx-auto min-h-[100dvh] max-w-md px-4 pb-8">
        <header className="sticky top-0 z-20 -mx-4 border-b border-border/70 bg-background/95 px-4 pb-4 pt-[max(1rem,env(safe-area-inset-top))] backdrop-blur">
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label={copy.back}
              data-testid="link-search-back"
              className="flex size-10 shrink-0 items-center justify-center rounded-full bg-card text-foreground shadow-sm transition-transform active:scale-95"
              onClick={() => {
                if (window.history.length > 1) window.history.back();
                else void navigate({ to: "/" });
              }}
            >
              <BackIcon className="size-[18px]" />
            </button>
            <label className="flex h-12 min-w-0 flex-1 items-center gap-2.5 rounded-full border border-border bg-card px-4 shadow-[0_3px_12px_rgba(65,48,29,0.04)] focus-within:border-foreground/30">
              <Search aria-hidden="true" className="size-[17px] shrink-0 text-muted-foreground" />
              <input
                ref={inputRef}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") saveCurrentQuery();
                  if (event.key === "Escape") setQuery("");
                }}
                placeholder={copy.placeholder}
                aria-label={
                  isFrench
                    ? "Rechercher des personnes et des publications"
                    : "ابحث عن أشخاص أو منشورات"
                }
                data-testid="input-search"
                className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground/75"
              />
              {query ? (
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    inputRef.current?.focus();
                  }}
                  aria-label={isFrench ? "Effacer la recherche" : "مسح البحث"}
                  data-testid="button-clear-search"
                  className="flex size-7 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-surface"
                >
                  <X className="size-4" />
                </button>
              ) : null}
            </label>
          </div>
          <div className="mt-4 flex items-end justify-between px-1">
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-muted-foreground">
                QWORX / {copy.title}
              </p>
              <h1 className="mt-1 text-[23px] font-extrabold leading-tight tracking-[-0.045em]">
                {normalizedQuery ? (
                  <>
                    {copy.title}: <span className="text-primary">{query.trim()}</span>
                  </>
                ) : (
                  copy.title
                )}
              </h1>
            </div>
            {normalizedQuery ? (
              <span
                data-testid="text-search-result-count"
                className="mb-1 rounded-full bg-surface px-2.5 py-1 text-[10px] font-bold text-muted-foreground"
              >
                {matchingProfiles.length + matchingPosts.length} {copy.results}
              </span>
            ) : null}
          </div>
          {!normalizedQuery && profession ? (
            <div className="mt-3 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {(searchSuggestions[profession] ?? []).map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => activateQuery(t(suggestion))}
                  aria-label={`${copy.title}: ${suggestion}`}
                  data-testid={`button-search-suggestion-${suggestion}`}
                  className="shrink-0 rounded-full border border-border bg-card px-3 py-2 text-[11px] font-bold text-secondary-foreground transition-colors hover:border-foreground/25 hover:bg-surface"
                >
                  {t(suggestion)}
                </button>
              ))}
            </div>
          ) : null}
        </header>

        {normalizedQuery ? (
          <div className="space-y-7 pt-6">
            <section aria-labelledby="search-account-heading">
              <SectionTitle
                id="search-account-heading"
                label={copy.accounts}
                count={matchingProfiles.length}
              />
              {isLoading ? (
                <LoadingRows />
              ) : matchingProfiles.length ? (
                <div className="mt-3 space-y-2">
                  {matchingProfiles.map((profile) => (
                    <AccountRow
                      key={profile.id}
                      profile={profile}
                      isFrench={isFrench}
                      onVisit={() => {
                        saveCurrentQuery();
                        recordProfile(profile);
                      }}
                    />
                  ))}
                </div>
              ) : (
                <p
                  data-testid="empty-search-accounts"
                  className="mt-3 rounded-2xl bg-surface px-4 py-5 text-sm text-muted-foreground"
                >
                  {copy.noAccounts}
                </p>
              )}
            </section>

            <section aria-labelledby="search-post-heading">
              <SectionTitle
                id="search-post-heading"
                label={copy.posts}
                count={matchingPosts.length}
              />
              {isLoading ? (
                <LoadingRows />
              ) : matchingPosts.length ? (
                <div className="mt-3 space-y-2.5">
                  {matchingPosts.map((post) => (
                    <Link
                      key={post.id}
                      to="/posts/$postId"
                      params={{ postId: post.id }}
                      onClick={saveCurrentQuery}
                      aria-label={`${copy.searchPosts}: ${post.authorName}`}
                      data-testid={`link-search-post-${post.id}`}
                      className="group flex gap-3 rounded-2xl border border-border/80 bg-card p-3 shadow-[0_2px_10px_rgba(65,48,29,0.035)] transition-transform active:scale-[0.99]"
                    >
                      {post.mediaUrl ? (
                        <img
                          src={post.mediaUrl}
                          alt=""
                          className="size-[76px] shrink-0 rounded-xl bg-surface object-cover"
                        />
                      ) : (
                        <span className="flex size-[76px] shrink-0 items-center justify-center rounded-xl bg-surface text-muted-foreground">
                          <Search className="size-5" />
                        </span>
                      )}
                      <span className="min-w-0 flex-1 self-center">
                        <span className="flex items-center gap-2">
                          <strong className="truncate text-[13px] font-extrabold">
                            {post.authorName}
                          </strong>
                          {post.authorCity ? (
                            <span className="inline-flex shrink-0 items-center gap-1 text-[10px] text-muted-foreground">
                              <MapPin className="size-3" />
                              <span className="max-w-20 truncate">{post.authorCity}</span>
                            </span>
                          ) : null}
                        </span>
                        <span className="mt-1.5 block line-clamp-3 text-xs leading-relaxed text-secondary-foreground">
                          {post.caption}
                        </span>
                      </span>
                    </Link>
                  ))}
                </div>
              ) : (
                <p
                  data-testid="empty-search-posts"
                  className="mt-3 rounded-2xl bg-surface px-4 py-5 text-sm text-muted-foreground"
                >
                  {copy.noPosts}
                </p>
              )}
            </section>
            {isError ? (
              <ErrorNotice message={copy.error} retry={copy.retry} onRetry={() => void refetch()} />
            ) : null}
          </div>
        ) : (
          <div className="space-y-8 pt-6">
            <section aria-labelledby="recent-search-heading">
              <div className="flex items-center justify-between gap-3">
                <SectionTitle id="recent-search-heading" label={copy.recent} />
                {history.length > 5 ? (
                  <button
                    type="button"
                    onClick={() => setShowAllHistory((current) => !current)}
                    aria-label={showAllHistory ? copy.viewLess : copy.viewAll}
                    data-testid="button-view-all-search-history"
                    className="rounded-full px-2.5 py-1.5 text-[11px] font-extrabold text-primary transition-colors hover:bg-surface"
                  >
                    {showAllHistory ? copy.viewLess : copy.viewAll}
                  </button>
                ) : null}
              </div>
              {visibleHistory.length ? (
                <div className="mt-3 divide-y divide-border/70">
                  {visibleHistory.map((entry) => (
                    <div
                      key={entry.key}
                      data-testid={`row-search-history-${entry.key.replace(/[^a-z0-9-]/gi, "-")}`}
                      className="relative flex min-h-[58px] items-center gap-3 py-2"
                    >
                      {entry.type === "query" ? (
                        <>
                          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-surface text-muted-foreground">
                            <Clock3 className="size-4" />
                          </span>
                          <button
                            type="button"
                            onClick={() => activateQuery(entry.query)}
                            aria-label={`${copy.title}: ${entry.query}`}
                            data-testid={`button-reuse-search-${entry.key.replace(/[^a-z0-9-]/gi, "-")}`}
                            className="min-w-0 flex-1 truncate text-start text-sm font-semibold"
                          >
                            {entry.query}
                          </button>
                        </>
                      ) : (
                        <>
                          <Link
                            to="/profiles/$profileId"
                            params={{ profileId: entry.id }}
                            search={entry.role ? { role: entry.role } : {}}
                            onClick={() => {
                              const current = profiles.find((profile) => profile.id === entry.id);
                              if (current) recordProfile(current);
                            }}
                            aria-label={entry.name}
                            data-testid={`link-recent-profile-${entry.id}`}
                            className="flex min-w-0 flex-1 items-center gap-3"
                          >
                            <ProfileAvatar image={entry.avatarUrl} name={entry.name} />
                            <span className="min-w-0 flex-1">
                              <strong className="block truncate text-sm">{entry.name}</strong>
                              <span className="mt-0.5 block truncate text-[10px] text-muted-foreground">
                                {roleLabel(entry.role, isFrench)}
                                {entry.city ? ` · ${entry.city}` : ""}
                              </span>
                            </span>
                          </Link>
                        </>
                      )}
                      <div className="relative">
                        <button
                          type="button"
                          onClick={() =>
                            setOpenMenu((current) => (current === entry.key ? null : entry.key))
                          }
                          aria-label={`${copy.openOptions}: ${entry.type === "query" ? entry.query : entry.name}`}
                          aria-expanded={openMenu === entry.key}
                          data-testid={`button-history-options-${entry.key.replace(/[^a-z0-9-]/gi, "-")}`}
                          className="flex size-9 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-surface"
                        >
                          <MoreHorizontal className="size-[18px]" />
                        </button>
                        {openMenu === entry.key ? (
                          <div className="absolute end-0 top-10 z-10 min-w-36 rounded-xl border border-border bg-card p-1.5 shadow-lg">
                            <button
                              type="button"
                              onClick={() => {
                                setHistory((current) =>
                                  current.filter((item) => item.key !== entry.key),
                                );
                                setOpenMenu(null);
                              }}
                              aria-label={`${copy.deleteHistory}: ${entry.type === "query" ? entry.query : entry.name}`}
                              data-testid={`button-delete-history-${entry.key.replace(/[^a-z0-9-]/gi, "-")}`}
                              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-start text-xs font-bold text-destructive hover:bg-destructive/5"
                            >
                              <Trash2 className="size-3.5" />
                              {copy.delete}
                            </button>
                          </div>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div
                  data-testid="empty-search-history"
                  className="mt-3 flex items-center gap-3 rounded-2xl bg-surface px-4 py-4"
                >
                  <span className="flex size-9 items-center justify-center rounded-full bg-background text-muted-foreground">
                    <Clock3 className="size-4" />
                  </span>
                  <p className="text-xs leading-relaxed text-muted-foreground">{copy.noHistory}</p>
                </div>
              )}
            </section>

            <section aria-labelledby="suggested-accounts-heading">
              <div className="flex items-center justify-between gap-3">
                <SectionTitle id="suggested-accounts-heading" label={copy.suggested} />
                {allSuggestions.length > 10 ? (
                  <button
                    type="button"
                    onClick={() => setShowAllSuggested((current) => !current)}
                    aria-label={showAllSuggested ? copy.viewLess : copy.viewAll}
                    data-testid="button-view-all-suggested"
                    className="rounded-full px-2.5 py-1.5 text-[11px] font-extrabold text-primary transition-colors hover:bg-surface"
                  >
                    {showAllSuggested ? copy.viewLess : copy.viewAll}
                  </button>
                ) : null}
              </div>
              {isLoading ? (
                <div className="mt-3 flex gap-3 overflow-hidden">
                  {[0, 1, 2].map((item) => (
                    <div
                      key={item}
                      className="h-[190px] w-[156px] shrink-0 animate-pulse rounded-2xl bg-surface"
                    />
                  ))}
                </div>
              ) : suggestions.length ? (
                <div className="mt-3 -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  {suggestions.map((profile) => (
                    <SuggestedAccountCard
                      key={profile.id}
                      profile={profile}
                      isFrench={isFrench}
                      isFollowing={followOverrides[profile.id] ?? followingIds.has(profile.id)}
                      isPending={followingId === profile.id}
                      onToggle={() => void toggleFollow(profile)}
                      onVisit={() => recordProfile(profile)}
                      copy={{
                        follow: copy.follow,
                        following: copy.following,
                        unfollow: copy.unfollow,
                      }}
                    />
                  ))}
                </div>
              ) : (
                <p
                  data-testid="empty-suggested-accounts"
                  className="mt-3 rounded-2xl bg-surface px-4 py-5 text-sm text-muted-foreground"
                >
                  {copy.noSuggestions}
                </p>
              )}
              {isError ? (
                <ErrorNotice
                  message={copy.error}
                  retry={copy.retry}
                  onRetry={() => void refetch()}
                />
              ) : null}
              {followError ? (
                <p
                  role="alert"
                  data-testid="status-follow-profile-error"
                  className="mt-2 text-xs font-semibold text-destructive"
                >
                  {copy.followFailed}
                </p>
              ) : null}
            </section>
          </div>
        )}
      </main>
      <QworxBottomNav active="home" />
    </div>
  );
}

function roleLabel(role: string, isFrench: boolean) {
  const labels: Record<string, { ar: string; fr: string }> = {
    supplier: { ar: "مورد", fr: "Fournisseur" },
    worker: { ar: "حرفي", fr: "Artisan" },
    customer: { ar: "زبون", fr: "Client" },
    showroom: { ar: "معرض", fr: "Showroom" },
    workshop: { ar: "ورشة", fr: "Atelier" },
    workshopOwner: { ar: "صاحب ورشة", fr: "Atelier" },
    transporter: { ar: "ناقل", fr: "Transporteur" },
  };
  return labels[role]?.[isFrench ? "fr" : "ar"] ?? role;
}

function ProfileAvatar({ image, name }: { image?: string | null; name: string }) {
  const avatar = profileImageUrl(image);
  const initials =
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0] ?? "")
      .join("") || "Q";
  return avatar ? (
    <img src={avatar} alt="" className="size-10 shrink-0 rounded-full bg-surface object-cover" />
  ) : (
    <span
      className="flex size-10 shrink-0 items-center justify-center rounded-full bg-surface text-[13px] font-extrabold text-primary"
      aria-hidden="true"
    >
      {initials}
    </span>
  );
}

function AccountRow({
  profile,
  isFrench,
  onVisit,
}: {
  profile: QworxDirectoryProfile;
  isFrench: boolean;
  onVisit: () => void;
}) {
  return (
    <Link
      to="/profiles/$profileId"
      params={{ profileId: profile.id }}
      search={{ role: profile.role }}
      onClick={onVisit}
      aria-label={`${profile.name}, ${roleLabel(profile.role, isFrench)}`}
      data-testid={`link-search-profile-${profile.id}`}
      className="flex items-center gap-3 rounded-2xl border border-border/80 bg-card p-3 shadow-[0_2px_10px_rgba(65,48,29,0.035)] transition-transform active:scale-[0.99]"
    >
      <ProfileAvatar image={profile.avatarUrl} name={profile.name} />
      <span className="min-w-0 flex-1">
        <strong className="block truncate text-sm font-extrabold">{profile.name}</strong>
        <span className="mt-1 flex items-center gap-1 text-[11px] text-muted-foreground">
          <span className="truncate">{roleLabel(profile.role, isFrench)}</span>
          {profile.city ? (
            <>
              <span aria-hidden="true">·</span>
              <span className="inline-flex min-w-0 items-center gap-1 truncate">
                <MapPin className="size-3 shrink-0" />
                {profile.city}
              </span>
            </>
          ) : null}
        </span>
        {profile.bio ? (
          <span className="mt-1 block line-clamp-1 text-[10px] text-secondary-foreground">
            {profile.bio}
          </span>
        ) : null}
      </span>
    </Link>
  );
}

function SuggestedAccountCard({
  profile,
  isFrench,
  isFollowing,
  isPending,
  onToggle,
  onVisit,
  copy,
}: {
  profile: QworxDirectoryProfile;
  isFrench: boolean;
  isFollowing: boolean;
  isPending: boolean;
  onToggle: () => void;
  onVisit: () => void;
  copy: { follow: string; following: string; unfollow: string };
}) {
  return (
    <article
      data-testid={`card-suggested-profile-${profile.id}`}
      className="w-[164px] shrink-0 snap-start overflow-hidden rounded-2xl border border-border/80 bg-card shadow-[0_3px_14px_rgba(65,48,29,0.055)]"
    >
      <Link
        to="/profiles/$profileId"
        params={{ profileId: profile.id }}
        search={{ role: profile.role }}
        onClick={onVisit}
        aria-label={profile.name}
        data-testid={`link-suggested-profile-${profile.id}`}
        className="block text-center"
      >
        <div className="flex h-[112px] w-full items-center justify-center overflow-hidden bg-surface">
          {profileImageUrl(profile.avatarUrl) ? (
            <img
              src={profileImageUrl(profile.avatarUrl)}
              alt=""
              className="size-full object-cover"
            />
          ) : (
            <span className="flex size-full items-center justify-center bg-gradient-to-br from-primary/15 to-surface">
              <ProfileAvatar image={null} name={profile.name} />
            </span>
          )}
        </div>
        <span className="block px-3 pb-2 pt-2.5">
          <strong className="block w-full truncate text-[13px] font-extrabold">
            {profile.name}
          </strong>
          <span className="mt-1 block w-full truncate text-[10px] font-semibold text-secondary-foreground">
            {roleLabel(profile.role, isFrench)}
          </span>
          {profile.city ? (
            <span className="mt-1 inline-flex max-w-full items-center gap-1 text-[10px] text-muted-foreground">
              <MapPin className="size-3 shrink-0" />
              <span className="truncate">{profile.city}</span>
            </span>
          ) : (
            <span className="mt-1 block h-[15px]" />
          )}
        </span>
      </Link>
      <div className="px-3 pb-3 pt-1">
        <button
          type="button"
          onClick={onToggle}
          disabled={isPending}
          aria-label={`${isFollowing ? copy.unfollow : copy.follow} ${profile.name}`}
          aria-pressed={isFollowing}
          data-testid={`button-follow-profile-${profile.id}`}
          className={`flex h-9 w-full items-center justify-center gap-2 rounded-xl text-[11px] font-extrabold transition-colors disabled:opacity-60 ${isFollowing ? "bg-surface text-foreground" : "bg-primary text-primary-foreground hover:opacity-90"}`}
        >
          {isFollowing ? (
            <UserRoundCheck className="size-3.5" />
          ) : (
            <UserRoundPlus className="size-3.5" />
          )}
          <span>{isFollowing ? copy.following : copy.follow}</span>
        </button>
      </div>
    </article>
  );
}

function SectionTitle({ id, label, count }: { id: string; label: string; count?: number }) {
  return (
    <h2 id={id} className="flex items-center gap-2 text-[14px] font-extrabold tracking-[-0.02em]">
      {label}
      {typeof count === "number" ? (
        <span className="rounded-full bg-surface px-2 py-0.5 text-[10px] font-bold text-muted-foreground">
          {count}
        </span>
      ) : null}
    </h2>
  );
}

function LoadingRows() {
  return (
    <div aria-label="Loading search results" className="mt-3 space-y-2">
      {[0, 1, 2].map((item) => (
        <div
          key={item}
          className="flex h-[66px] animate-pulse items-center gap-3 rounded-2xl bg-surface px-3"
        >
          <span className="size-10 rounded-full bg-border/70" />
          <span className="flex-1 space-y-2">
            <span className="block h-3 w-2/5 rounded-full bg-border/70" />
            <span className="block h-2.5 w-3/5 rounded-full bg-border/70" />
          </span>
        </div>
      ))}
    </div>
  );
}

function ErrorNotice({
  message,
  retry,
  onRetry,
}: {
  message: string;
  retry: string;
  onRetry: () => void;
}) {
  return (
    <div
      role="alert"
      data-testid="status-search-error"
      className="rounded-2xl border border-destructive/20 bg-destructive/5 p-4"
    >
      <p className="text-sm font-semibold">{message}</p>
      <button
        type="button"
        onClick={onRetry}
        aria-label={retry}
        data-testid="button-retry-search"
        className="mt-2 rounded-lg px-2 py-1 text-xs font-extrabold text-destructive hover:bg-destructive/5"
      >
        {retry}
      </button>
    </div>
  );
}
