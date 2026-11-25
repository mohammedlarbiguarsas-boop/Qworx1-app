import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import {
  Bookmark,
  Check,
  ChevronDown,
  Clapperboard,
  Heart,
  Menu,
  MessageCircle,
  MoreHorizontal,
  MoreVertical,
  Music2,
  Pause,
  Play,
  Search,
  Share2,
  Volume2,
  VolumeX,
} from "lucide-react";

import workSampleVideo from "@/assets/work-sample-loop.mp4";
import { QworxBottomNav } from "@/components/QworxBottomNav";
import { QworxCommentsSheet } from "@/components/QworxCommentsSheet";
import { profileImageUrl } from "@/components/ProfileEditor";
import { useOpenQworxDrawer } from "@/components/QworxHeader";
import type { SharedPost } from "@/components/QworxPostCard";
import { useI18n } from "@/lib/i18n";
import { feedPosts } from "@/lib/feed";
import { useQworxState } from "@/lib/qworx";

export const Route = createFileRoute("/reels")({
  validateSearch: (search: Record<string, unknown>): { postId?: string } => ({
    ...(typeof search["postId"] === "string" ? { postId: search["postId"] } : {}),
  }),
  head: () => ({ meta: [{ title: "Reels — Qworx" }] }),
  component: ReelsPage,
});

type Reel = SharedPost & { isDemo: boolean; savedCount?: number };
const professionalReelRoles = new Set([
  "supplier",
  "worker",
  "workshopOwner",
  "sewing",
  "workshop",
  "showroom",
  "transporter",
]);

const roleLabels: Record<string, string> = {
  worker: "حرفي",
  supplier: "مورد",
  showroom: "معرض",
  workshopOwner: "صاحب ورشة",
  sewing: "ورشة خياطة",
  workshop: "ورشة",
  customer: "زبون",
};

function ReelAvatar({ reel }: { reel: Reel }) {
  return reel.authorAvatarUrl ? (
    <img
      src={profileImageUrl(reel.authorAvatarUrl)}
      alt=""
      className="size-10 rounded-full border-2 border-white/80 object-cover shadow-md"
    />
  ) : (
    <span className="flex size-10 items-center justify-center rounded-full border-2 border-white/80 bg-[#ead8c2] text-sm font-extrabold text-[#573c29] shadow-md">
      {reel.authorName.slice(0, 1)}
    </span>
  );
}

function ReelsPage() {
  const { dir, t } = useI18n();
  const { postId } = Route.useSearch();
  const openDrawer = useOpenQworxDrawer();
  const { state, action, isLoading, isError, refetch } = useQworxState();
  const scrollerRef = useRef<HTMLDivElement>(null);
  const videoRefs = useRef(new Map<string, HTMLVideoElement>());
  const [activeId, setActiveId] = useState("");
  const [playing, setPlaying] = useState(true);
  const [muted, setMuted] = useState(true);
  const [menuFor, setMenuFor] = useState("");
  const [commentsFor, setCommentsFor] = useState<Reel | null>(null);
  const [followOverrides, setFollowOverrides] = useState<Record<string, boolean>>({});
  const [followPendingId, setFollowPendingId] = useState<string | null>(null);
  const [saved, setSaved] = useState<Record<string, boolean>>({});
  const [expandedCaptions, setExpandedCaptions] = useState<Record<string, boolean>>({});
  const [demoLiked, setDemoLiked] = useState<Record<string, boolean>>({});
  const [demoShares, setDemoShares] = useState<Record<string, number>>({});
  const [hidden, setHidden] = useState<Record<string, boolean>>({});
  const [feedback, setFeedback] = useState("");
  const [shareError, setShareError] = useState("");

  const reels: Reel[] = [
    ...(state?.feedPosts ?? [])
      .filter(
        (post) =>
          post.mediaType === "video" &&
          !!post.mediaUrl &&
          professionalReelRoles.has(post.authorRole),
      )
      .map((post) => ({ ...post, isDemo: false })),
    ...feedPosts
      .filter((post) => post.media === "video" && professionalReelRoles.has(post.role))
      .map((post) => ({
        id: post.id,
        workerId: post.profileId,
        authorName: post.author,
        authorAvatarUrl: post.avatar,
        authorRole: post.role,
        authorCity: post.location,
        authorPhone: post.phone,
        authorSpecialties: [],
        caption: post.captionText ?? t(post.captionKey),
        mediaUrl: workSampleVideo,
        mediaType: "video",
        shareCount: 0,
        isSponsored: post.promo === "sponsored",
        createdAt: "",
        likeCount: 0,
        likedByMe: false,
        comments: post.comments.map((comment) => ({
          id: comment.id,
          postId: post.id,
          userId: comment.author,
          authorName: comment.author,
          authorAvatarUrl: "",
          body: t(comment.bodyKey),
          mediaUrl: null,
          mediaType: null,
          parentCommentId: null,
          likeCount: 0,
          likedByMe: false,
          createdAt: "",
        })),
        isDemo: true,
        savedCount: post.saves,
      })),
  ];
  const visibleReels = reels.filter((reel) => !hidden[reel.id]);
  const visibleReelIds = visibleReels.map((reel) => reel.id).join("|");
  const selectedPostVisible = visibleReels.some((reel) => reel.id === postId);
  const commentsPost = commentsFor;
  const followingIds = new Set((state?.followingProfiles ?? []).map((profile) => profile.id));
  const profileIdForReel = (reel: Reel) =>
    reel.isDemo
      ? state?.profileDirectory?.find(
          (profile) => profile.id === reel.workerId || profile.name === reel.authorName,
        )?.id
      : reel.workerId;
  const isFollowingReel = (reel: Reel) => {
    const profileId = profileIdForReel(reel);
    return profileId ? (followOverrides[profileId] ?? followingIds.has(profileId)) : false;
  };

  useEffect(() => {
    const root = scrollerRef.current;
    if (!root) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const reelId = (entry.target as HTMLElement).dataset["reelId"] ?? "";
          const video = videoRefs.current.get(reelId);
          if (!video) continue;
          if (entry.isIntersecting && entry.intersectionRatio >= 0.7) {
            setActiveId(reelId);
            void video.play().catch(() => setPlaying(false));
          } else {
            video.pause();
          }
        }
      },
      { root, threshold: [0.2, 0.7, 0.95] },
    );
    root.querySelectorAll("[data-reel-id]").forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, [visibleReelIds]);

  useEffect(() => {
    if (!postId || !selectedPostVisible) return;
    document.getElementById(`reel-${postId}`)?.scrollIntoView({ block: "start" });
    setActiveId(postId);
  }, [postId, selectedPostVisible]);

  useEffect(() => {
    const video = videoRefs.current.get(activeId);
    if (!video) return;
    video.muted = muted;
    if (playing) void video.play().catch(() => setPlaying(false));
    else video.pause();
  }, [activeId, playing, muted]);

  const toggleLike = async (reel: Reel) => {
    setFeedback("");
    if (reel.isDemo) {
      setDemoLiked((current) => ({ ...current, [reel.id]: !(current[reel.id] ?? false) }));
      return;
    }
    try {
      await action.mutateAsync({
        data: { action: "togglePostLike", data: { postId: reel.id } },
      });
    } catch {
      setFeedback("تعذر تسجيل الإعجاب. تحقق من الاتصال ثم حاول مجدداً.");
    }
  };

  const toggleFollow = async (reel: Reel) => {
    const profileId = profileIdForReel(reel);
    if (!profileId) return;
    const wasFollowing = isFollowingReel(reel);
    setFollowPendingId(reel.id);
    setFollowOverrides((current) => ({ ...current, [profileId]: !wasFollowing }));
    setFeedback("");
    try {
      await action.mutateAsync({
        data: { action: "toggleProfileFollow", data: { profileId } },
      });
      setFollowOverrides((current) => {
        const next = { ...current };
        delete next[profileId];
        return next;
      });
    } catch {
      setFollowOverrides((current) => ({ ...current, [profileId]: wasFollowing }));
      setFeedback("تعذر تحديث المتابعة. حاول مجدداً.");
    } finally {
      setFollowPendingId(null);
    }
  };

  const shareReel = async (reel: Reel) => {
    setShareError("");
    const url = new URL(
      `${import.meta.env.BASE_URL}reels?postId=${encodeURIComponent(reel.id)}`,
      window.location.origin,
    ).toString();
    try {
      if (navigator.share) {
        await navigator.share({
          title: reel.authorName,
          text: reel.caption || "فيديو على Qworx",
          url,
        });
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(url);
        setFeedback("تم نسخ رابط الفيديو");
      } else {
        throw new Error("Sharing unavailable");
      }
      if (reel.isDemo) {
        setDemoShares((current) => ({
          ...current,
          [reel.id]: (current[reel.id] ?? 0) + 1,
        }));
      } else {
        await action.mutateAsync({
          data: { action: "recordPostShare", data: { postId: reel.id } },
        });
      }
    } catch (cause) {
      if ((cause as { name?: string })?.name !== "AbortError") {
        setShareError("تعذرت مشاركة الفيديو. حاول مرة أخرى.");
      }
    }
  };

  const copyLink = async (reel: Reel) => {
    try {
      await navigator.clipboard.writeText(
        new URL(
          `${import.meta.env.BASE_URL}reels?postId=${encodeURIComponent(reel.id)}`,
          window.location.origin,
        ).toString(),
      );
      setFeedback("تم نسخ رابط الفيديو");
    } catch {
      setShareError("تعذر نسخ الرابط في هذا المتصفح.");
    }
    setMenuFor("");
  };

  const commentCount = (reel: Reel) => reel.comments.length;
  const shareCount = (reel: Reel) => reel.shareCount + (demoShares[reel.id] ?? 0);
  const likeCount = (reel: Reel) =>
    reel.likeCount + (reel.isDemo && (demoLiked[reel.id] ?? false) ? 1 : 0);
  const isLiked = (reel: Reel) =>
    reel.isDemo ? (demoLiked[reel.id] ?? false) : reel.likedByMe;

  return (
      <div dir={dir} className="fixed inset-0 z-10 overflow-hidden bg-[#171512] text-white">
      <div
        ref={scrollerRef}
        className="h-[100dvh] snap-y snap-mandatory overflow-y-auto overscroll-y-contain scroll-smooth"
        data-testid="reels-feed"
      >
        {visibleReels.map((reel) => (
          <article
            key={reel.id}
            id={`reel-${reel.id}`}
            data-reel-id={reel.id}
            data-testid={`reel-post-${reel.id}`}
            className="relative isolate h-[100dvh] snap-start snap-always overflow-hidden bg-[#171512]"
          >
            <video
              ref={(node) => {
                if (node) videoRefs.current.set(reel.id, node);
                else videoRefs.current.delete(reel.id);
              }}
              src={reel.isDemo ? (reel.mediaUrl ?? undefined) : profileImageUrl(reel.mediaUrl ?? "")}
              playsInline
              muted
              loop
              autoPlay
              preload="metadata"
              onClick={() => setPlaying((value) => !value)}
              onPlay={() => setPlaying(true)}
              onPause={() => {
                if (activeId === reel.id) setPlaying(false);
              }}
              aria-label={`فيديو ${reel.authorName}`}
              data-testid={`video-reel-${reel.id}`}
              className="absolute inset-0 size-full cursor-pointer object-cover"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/50 via-transparent via-40% to-black/80" />

            <div dir="ltr" className="absolute inset-x-0 top-0 z-10 flex items-center justify-between px-4 pt-[max(1rem,env(safe-area-inset-top))]">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={openDrawer}
                  aria-label="فتح القائمة الجانبية"
                  data-testid="button-reels-drawer"
                  className="flex size-10 items-center justify-center rounded-full bg-black/30 text-white backdrop-blur-md transition-colors hover:bg-black/50"
                >
                  <Menu className="size-5" />
                </button>
                <div className="flex items-center gap-2 text-sm font-extrabold tracking-wide">
                  <Clapperboard className="size-[18px]" />
                  <span>Reels</span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Link
                  to="/search"
                  aria-label="البحث"
                  data-testid="link-reels-search"
                  className="flex size-10 items-center justify-center rounded-full bg-black/30 backdrop-blur-md transition-colors hover:bg-black/50"
                >
                  <Search className="size-5" />
                </Link>
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setMenuFor((current) => (current === reel.id ? "" : reel.id))}
                    aria-label="خيارات الفيديو"
                    aria-expanded={menuFor === reel.id}
                    data-testid={`button-reel-options-${reel.id}`}
                    className="flex size-10 items-center justify-center rounded-full bg-black/30 backdrop-blur-md transition-colors hover:bg-black/50"
                  >
                     <MoreHorizontal className="size-5" />
                  </button>
                  {menuFor === reel.id ? (
                    <div
                      role="menu"
                      className="absolute end-0 top-12 z-30 w-48 overflow-hidden rounded-2xl border border-white/10 bg-[#29241f]/95 p-1.5 shadow-xl backdrop-blur-xl"
                    >
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => void copyLink(reel)}
                        className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-start text-xs font-bold hover:bg-white/10"
                      >
                        <Check className="size-4" /> نسخ رابط الفيديو
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setHidden((current) => ({ ...current, [reel.id]: true }));
                          setMenuFor("");
                        }}
                        className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-start text-xs font-bold hover:bg-white/10"
                      >
                        <ChevronDown className="size-4" /> إخفاء هذا الفيديو
                      </button>
                    </div>
                  ) : null}
                </div>
              </div>
            </div>

            <div className="absolute bottom-[calc(6.5rem+env(safe-area-inset-bottom))] right-3 z-10 flex flex-col items-center gap-5 sm:right-[max(calc((100vw-30rem)/2),1rem)]">
              <ActionButton
                icon={Heart}
                label="إعجاب"
                count={likeCount(reel)}
                active={isLiked(reel)}
                testId={`button-reel-like-${reel.id}`}
                onClick={() => void toggleLike(reel)}
              />
              <ActionButton
                icon={MessageCircle}
                label="تعليق"
                count={commentCount(reel)}
                testId={`button-reel-comments-${reel.id}`}
                onClick={() => {
                  setCommentsFor(reel);
                }}
              />
              <ActionButton
                icon={Share2}
                label="مشاركة"
                count={shareCount(reel)}
                testId={`button-reel-share-${reel.id}`}
                onClick={() => void shareReel(reel)}
              />
              <ActionButton
                icon={Bookmark}
                label="حفظ"
                count={(reel.savedCount ?? 0) + (saved[reel.id] ? 1 : 0)}
                active={saved[reel.id] ?? false}
                testId={`button-reel-save-${reel.id}`}
                onClick={() =>
                  setSaved((current) => ({ ...current, [reel.id]: !current[reel.id] }))
                }
              />
              <ActionButton
                icon={MoreVertical}
                label="المزيد"
                testId={`button-reel-more-${reel.id}`}
                onClick={() => setMenuFor((current) => (current === reel.id ? "" : reel.id))}
              />
            </div>

             <div dir="ltr" className="absolute bottom-[calc(6.7rem+env(safe-area-inset-bottom))] left-4 z-10 w-[70vw] max-w-[calc(100vw-5rem)] sm:left-1/2 sm:w-[min(70vw,28rem)] sm:-translate-x-1/2">
               {reel.isSponsored ? (
                 <span className="mb-2 inline-flex rounded-full border border-white/20 bg-black/35 px-2.5 py-1 text-[10px] font-extrabold backdrop-blur">
                   إعلان
                 </span>
               ) : null}
              <div className="flex items-center gap-2.5">
                <ReelAvatar reel={reel} />
                <div dir={dir} className="min-w-0">
                  <strong className="block truncate text-sm font-extrabold drop-shadow-md">
                    {reel.authorName}
                  </strong>
                  <span className="block truncate text-[11px] font-medium text-white/75">
                    {roleLabels[reel.authorRole] ?? reel.authorRole}
                    {reel.authorCity ? ` · ${reel.authorCity}` : ""}
                  </span>
                </div>
                {profileIdForReel(reel) ? (
                  <button
                    type="button"
                    aria-pressed={isFollowingReel(reel)}
                    disabled={followPendingId === reel.id}
                    data-testid={`button-reel-follow-${reel.id}`}
                    onClick={() => void toggleFollow(reel)}
                    className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-extrabold transition-colors disabled:opacity-60 ${
                      isFollowingReel(reel)
                        ? "border-white/40 bg-white/15 text-white"
                        : "border-white bg-white text-[#30271f]"
                    }`}
                  >
                    {isFollowingReel(reel) ? "متابَع" : "متابعة"}
                  </button>
                ) : null}
              </div>
              {reel.caption ? (
                <p
                  dir={dir}
                  className={`relative mt-3 max-w-full text-[13px] leading-6 text-white drop-shadow-md ${
                    expandedCaptions[reel.id] ? "" : "line-clamp-2 pe-16"
                  }`}
                >
                  {reel.caption}
                  {reel.caption.length > 90 ? (
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedCaptions((current) => ({
                          ...current,
                          [reel.id]: !current[reel.id],
                        }))
                      }
                      aria-expanded={expandedCaptions[reel.id] ?? false}
                      className={`font-extrabold text-white underline decoration-white/60 underline-offset-2 ${
                        expandedCaptions[reel.id]
                          ? "ms-1"
                          : "absolute inset-inline-end-0 bottom-0 rounded bg-[#201a15]/80 px-1"
                      }`}
                    >
                      {expandedCaptions[reel.id] ? "عرض أقل" : "… المزيد"}
                    </button>
                  ) : null}
                </p>
              ) : null}
              <div className="mt-2 flex items-center gap-2 text-[11px] text-white/80">
                <span className="flex size-5 items-center justify-center rounded-full bg-white/15">
                  <Music2 className="size-3" />
                </span>
                <span className="truncate">صوت أصلي · {reel.authorName}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setMuted((value) => !value)}
              aria-label={muted ? "تشغيل الصوت" : "كتم الصوت"}
              data-testid={`button-reel-volume-${reel.id}`}
              className="absolute right-4 top-[calc(4.5rem+env(safe-area-inset-top))] z-10 flex size-10 items-center justify-center rounded-full bg-black/35 text-white shadow-md backdrop-blur-md transition-colors hover:bg-black/55"
            >
              {muted ? <VolumeX className="size-5" /> : <Volume2 className="size-5" />}
            </button>
            <button
              type="button"
              onClick={() => setPlaying((value) => !value)}
              aria-label={playing && activeId === reel.id ? "إيقاف الفيديو" : "تشغيل الفيديو"}
              data-testid={`button-reel-play-${reel.id}`}
              className="absolute left-1/2 top-1/2 z-[1] flex size-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-black/30 text-white opacity-0 backdrop-blur-sm transition-opacity focus:opacity-100"
            >
              {playing && activeId === reel.id ? (
                <Pause className="size-6 fill-current" />
              ) : (
                <Play className="size-6 fill-current" />
              )}
            </button>
          </article>
        ))}
        {!visibleReels.length ? (
          <section className="flex h-[100dvh] flex-col items-center justify-center px-8 text-center">
            <span className="flex size-16 items-center justify-center rounded-3xl border border-white/15 bg-white/5 text-[#efd9bf]">
              <Clapperboard className="size-7" />
            </span>
            <h1 className="mt-5 text-xl font-extrabold">لا توجد فيديوهات بعد</h1>
            <p className="mt-2 max-w-xs text-sm leading-6 text-white/65">
              ستظهر هنا مقاطع الحرفيين والورش والموردين من مجتمع Qworx.
            </p>
            {isLoading ? (
              <p className="mt-4 text-xs text-white/50">جارٍ تحميل المقاطع…</p>
            ) : isError ? (
              <button
                type="button"
                onClick={() => void refetch()}
                className="mt-5 rounded-full bg-white px-4 py-2 text-xs font-bold text-[#30271f]"
              >
                إعادة المحاولة
              </button>
            ) : null}
          </section>
        ) : null}
      </div>

      {(feedback || shareError) ? (
        <p
          role={shareError ? "alert" : "status"}
          data-testid="status-reels-feedback"
          className={`fixed bottom-24 left-1/2 z-40 -translate-x-1/2 rounded-full px-4 py-2 text-xs font-bold shadow-lg ${
            shareError ? "bg-[#8e382d] text-white" : "bg-[#fff6e9] text-[#38291c]"
          }`}
        >
          {shareError || feedback}
        </p>
      ) : null}

      <QworxBottomNav active="reels" />
      {commentsPost ? (
        <QworxCommentsSheet
          post={commentsPost}
          open
          readOnly={commentsPost.isDemo}
          onOpenChange={(open) => {
            if (!open) setCommentsFor(null);
          }}
        />
      ) : null}
      {action.isPending ? (
        <span className="sr-only" role="status">
          جارٍ حفظ التفاعل
        </span>
      ) : null}
    </div>
  );
}

function ActionButton({
  icon: Icon,
  label,
  count,
  active = false,
  testId,
  onClick,
}: {
  icon: typeof Heart;
  label: string;
  count?: number;
  active?: boolean;
  testId: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`${label}${count === undefined ? "" : `، ${count}`}`}
      aria-pressed={label === "إعجاب" || label === "حفظ" ? active : undefined}
      data-testid={testId}
      className={`group flex w-12 flex-col items-center gap-1 text-white drop-shadow-md transition-transform active:scale-90 ${
        active ? "text-[#ffd1a7]" : ""
      }`}
    >
      <span
        className={`flex size-11 items-center justify-center rounded-full border border-white/20 bg-black/35 backdrop-blur-sm transition-colors group-hover:bg-black/55 ${
          active ? "text-[#ffc39b]" : ""
        }`}
      >
        <Icon className={`size-[21px] ${active && label === "إعجاب" ? "fill-current" : ""}`} />
      </span>
      <span className="text-[10px] font-extrabold leading-4">
        {count !== undefined ? count : label}
      </span>
    </button>
  );
}
