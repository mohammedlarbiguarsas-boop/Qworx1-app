import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  Heart,
  ImagePlus,
  MessageCircle,
  MapPin,
  MoreHorizontal,
  Play,
  Share2,
  Video,
} from "lucide-react";

import { useI18n } from "@/lib/i18n";
import { useQworxState } from "@/lib/qworx";
import { ConnectedPostCard } from "@/components/QworxPostCard";
import { PostMediaLightbox } from "@/components/PostMediaLightbox";
import { QworxContentComposer, type QworxComposerMode } from "@/components/QworxContentComposer";
import { feedPosts, roleKey, type FeedPost } from "@/lib/feed";
import { feedPriority, useProfession } from "@/lib/profession";
export type FeedFilter = "all" | "workshops" | "partnerships" | "materials";

export function FeedQuickFilters({
  value,
  onChange,
}: {
  value: FeedFilter;
  onChange: (value: FeedFilter) => void;
}) {
  const { t } = useI18n();
  return (
    <div className="flex gap-2 overflow-x-auto py-2" aria-label={t("feed.quickFilters")}>
      {(["all", "workshops", "partnerships", "materials"] as const).map((filter) => (
        <button
          key={filter}
          type="button"
          onClick={() => onChange(filter)}
          aria-pressed={value === filter}
          data-testid={`button-feed-filter-${filter}`}
          className={`shrink-0 rounded-full px-4 py-2 text-[12px] font-semibold ${
            value === filter
              ? "bg-foreground text-background"
              : "bg-surface text-secondary-foreground"
          }`}
        >
          {t(`feed.filter.${filter}` as const)}
        </button>
      ))}
    </div>
  );
}

export function FeedComposer() {
  const { state } = useQworxState();
  const isSupplier = state?.profile?.role === "supplier";
  const [mode, setMode] = useState<QworxComposerMode>("post");
  const [open, setOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const openComposer = (nextMode: QworxComposerMode) => {
    setMode(nextMode);
    setOpen(true);
    setMenuOpen(false);
  };

  return (
    <>
      <div className="flex items-center gap-3 bg-background px-4 py-4" data-testid="feed-composer">
        <button
          type="button"
          dir="rtl"
          aria-label={isSupplier ? "أعلن عن مواد أو عروض جديدة" : "اكتب منشوراً"}
          data-testid="input-feed-composer"
          onClick={() => openComposer("post")}
          className="flex h-12 min-w-0 flex-1 items-center rounded-2xl border border-border bg-card px-4 text-start text-[13px] font-medium text-[#898176] transition-colors hover:bg-surface focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#806148]"
        >
          {isSupplier ? "أعلن عن مخزون جديد أو مواد وعروض…" : "شارك عملاً أو فكرة…"}
        </button>
        <div className="relative shrink-0">
          <button
            type="button"
            aria-expanded={menuOpen}
            aria-label="إضافة صورة أو فيديو"
            data-testid="button-feed-add-media"
            onClick={() => setMenuOpen((value) => !value)}
            className="flex size-12 items-center justify-center rounded-full border border-border bg-surface text-[#4f4334] transition-colors hover:bg-[#e9ddcd] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#806148]"
          >
            <ImagePlus className="size-5" />
          </button>
          {menuOpen ? (
            <div
              role="menu"
              data-testid="menu-feed-add-media"
              className="absolute end-0 top-16 z-20 w-44 rounded-2xl border border-[#e8ddcf] bg-card py-1 shadow-lg"
            >
              <button
                type="button"
                role="menuitem"
                data-testid="button-feed-add-image"
                onClick={() => openComposer("post")}
                className="flex w-full items-center gap-2 px-3 py-2.5 text-start text-xs font-semibold hover:bg-[#f5f0e9]"
              >
                <ImagePlus className="size-4" /> إضافة صورة
              </button>
              <button
                type="button"
                role="menuitem"
                data-testid="button-feed-add-video"
                onClick={() => openComposer("video")}
                className="flex w-full items-center gap-2 px-3 py-2.5 text-start text-xs font-semibold hover:bg-[#f5f0e9]"
              >
                <Video className="size-4" /> إضافة فيديو
              </button>
            </div>
          ) : null}
        </div>
      </div>
      <QworxContentComposer mode={mode} open={open} onOpenChange={setOpen} />
    </>
  );
}

export function PostCard({ post }: { post: FeedPost; saveAsPost?: boolean }) {
  const { t, formatDate } = useI18n();
  const navigate = useNavigate();
  const [expanded, setExpanded] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [liked, setLiked] = useState(false);
  const [shareCount, setShareCount] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [hidden, setHidden] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;

    const closeOnOutsidePointer = (event: PointerEvent) => {
      if (event.target instanceof Node && !menuRef.current?.contains(event.target)) {
        setMenuOpen(false);
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };

    document.addEventListener("pointerdown", closeOnOutsidePointer);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsidePointer);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [menuOpen]);
  const validImages = post.images.filter(Boolean);
  const images = validImages.length ? validImages : [post.image];
  const caption = post.captionText ?? t(post.captionKey);
  const captionWords = caption.trim().split(/\s+/).filter(Boolean);
  const captionIsLong = captionWords.length > 34;
  const canExpand = captionIsLong;
  const visibleCaption =
    expanded || !captionIsLong ? caption : `${captionWords.slice(0, 34).join(" ")}…`;
  const publishedDate = post.publishedAt ? new Date(post.publishedAt) : null;
  const timeLabel =
    publishedDate && !Number.isNaN(publishedDate.getTime())
      ? t("supplier.publishedOn", { date: formatDate(publishedDate) })
      : t(post.timeKey, { count: post.timeCount });
  const postUrl = () =>
    new URL(`${import.meta.env.BASE_URL}posts/${post.id}`, window.location.origin).toString();

  const share = async () => {
    if (navigator.share) {
      await navigator.share({ title: post.author, text: caption, url: postUrl() });
      setShareCount((count) => count + 1);
    } else if (navigator.clipboard) {
      await navigator.clipboard.writeText(postUrl());
      setShareCount((count) => count + 1);
    }
  };

  const copyLink = async () => {
    try {
      if (navigator.clipboard) await navigator.clipboard.writeText(postUrl());
    } catch {
      // Keep the feed usable if clipboard access is denied.
    } finally {
      setMenuOpen(false);
    }
  };

  if (hidden) return null;

  return (
    <article
      data-testid={`card-catalog-post-${post.id}`}
      className="w-full overflow-hidden border-b border-border bg-card"
    >
      <header className="flex items-center gap-3 px-4 py-3">
        <Link
          to="/suppliers/$supplierId"
          params={{ supplierId: post.profileId }}
          className="shrink-0"
        >
          <img
            src={post.avatar}
            alt={post.author}
            loading="lazy"
            width={512}
            height={512}
            className="size-11 rounded-full object-cover"
          />
        </Link>
        <div className="min-w-0 flex-1">
          <Link
            to="/suppliers/$supplierId"
            params={{ supplierId: post.profileId }}
            className="block truncate text-sm font-bold text-foreground"
          >
            {post.author}
          </Link>
          <p className="mt-0.5 flex items-center gap-1 truncate text-[11.5px] text-muted-foreground">
            <MapPin className="size-3 shrink-0" />
            {post.location}
            <span aria-hidden>·</span>
            {timeLabel}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <div ref={menuRef} className="relative">
            <button
              type="button"
              aria-label="خيارات المنشور"
              aria-expanded={menuOpen}
              data-testid={`button-catalog-post-menu-${post.id}`}
              onClick={() => setMenuOpen((open) => !open)}
              className="flex size-9 items-center justify-center rounded-full text-muted-foreground hover:bg-surface"
            >
              <MoreHorizontal className="size-5" />
            </button>
            {menuOpen ? (
              <div
                role="menu"
                className="absolute end-0 top-10 z-20 w-44 rounded-xl border border-border bg-card py-1 shadow-lg"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => void copyLink()}
                  className="w-full px-3 py-2.5 text-start text-xs font-semibold hover:bg-surface"
                >
                  نسخ رابط المنشور
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => setHidden(true)}
                  className="w-full px-3 py-2.5 text-start text-xs font-semibold hover:bg-surface"
                >
                  إخفاء المنشور
                </button>
              </div>
            ) : null}
          </div>
        </div>
      </header>

      <div className="px-4 pb-3 pt-1">
        <p className="text-[13.5px] leading-relaxed text-secondary-foreground">
          {visibleCaption}
          {canExpand ? (
            <button
              type="button"
              onClick={() => setExpanded((value) => !value)}
              aria-expanded={expanded}
              data-testid={`button-expand-catalog-post-${post.id}`}
              className="inline px-1 font-semibold text-muted-foreground"
            >
              {expanded ? "عرض أقل" : "المزيد"}
            </button>
          ) : null}
        </p>
        {expanded && (post.descriptionText || post.descriptionKey) ? (
          <p className="pt-2 text-[13.5px] leading-relaxed text-secondary-foreground">
            {post.descriptionText ?? t(post.descriptionKey)}
          </p>
        ) : null}
      </div>

      {post.media === "video" ? (
        <Link
          to="/reels"
          search={{ postId: post.id }}
          data-testid={`link-catalog-post-reel-${post.id}`}
          aria-label={`مشاهدة فيديو ${post.author} في ${t("nav.reels")}`}
          className="relative block w-full transition-opacity active:opacity-90"
        >
          <img
            src={post.image}
            alt={post.imageAlt}
            loading="lazy"
            className="block h-auto max-h-[78vh] w-full object-contain"
            data-testid={`img-catalog-post-${post.id}`}
          />
          <span className="absolute inset-0 flex items-center justify-center">
            <span className="flex size-14 items-center justify-center rounded-full bg-background/80 backdrop-blur-sm">
              <Play className="size-6 fill-foreground text-foreground rtl:rotate-180" />
            </span>
          </span>
          <span className="absolute bottom-3 end-3 rounded-md bg-foreground/70 px-2 py-[3px] text-[11px] font-semibold text-background">
            {post.videoDuration}
          </span>
        </Link>
      ) : (
        <div
          className={images.length === 1 ? "w-full" : "grid w-full grid-cols-2 gap-[2px] bg-card"}
          data-testid={`grid-catalog-post-media-${post.id}`}
        >
          {images.slice(0, 4).map((src, index) => (
            <button
              key={`${src}-${index}`}
              type="button"
              onClick={() => setLightboxIndex(index)}
              aria-label={`عرض الصورة ${index + 1} من ${images.length}`}
              data-testid={`button-catalog-post-image-${post.id}-${index}`}
              className={`relative block w-full overflow-hidden ${
                images.length === 1
                  ? ""
                  : images.length === 3 && index === 0
                    ? "col-span-2 aspect-video"
                    : "aspect-square"
              }`}
            >
              <img
                src={src}
                alt={post.imageAlt}
                loading="lazy"
                className={
                  images.length === 1
                    ? "block h-auto w-full object-contain"
                    : "h-full w-full object-cover"
                }
                data-testid={`img-catalog-post-${post.id}-${index}`}
              />
              {index === 3 && images.length > 4 ? (
                <span className="absolute inset-0 flex items-center justify-center bg-black/55 text-2xl font-bold text-white">
                  +{images.length - 4}
                </span>
              ) : null}
            </button>
          ))}
        </div>
      )}

      <div
        className="flex items-center justify-between px-4 py-2 text-[11.5px] font-medium text-muted-foreground"
        data-testid={`post-totals-${post.id}`}
      >
        <span>{Number(liked)} إعجاب</span>
        <span className="flex items-center gap-3">
          <span>{post.comments.length} تعليق</span>
          <span>{shareCount} مشاركة</span>
        </span>
      </div>
      <div className="mx-4 border-t border-border" />
      <div className="grid grid-cols-3 px-2 py-1">
        <button
          type="button"
          onClick={() => setLiked((value) => !value)}
          aria-pressed={liked}
          data-testid={`button-like-feed-post-${post.id}`}
          className={`flex items-center justify-center gap-1.5 rounded-lg py-2.5 text-[12px] font-semibold ${
            liked ? "text-[#ad5144]" : "text-secondary-foreground hover:bg-surface"
          }`}
        >
          <Heart className={`size-4 ${liked ? "fill-current" : ""}`} />
          إعجاب
        </button>
        <button
          type="button"
          onClick={() => void navigate({ to: "/posts/$postId", params: { postId: post.id } })}
          data-testid={`button-comment-feed-post-${post.id}`}
          className="flex items-center justify-center gap-1.5 rounded-lg py-2.5 text-[12px] font-semibold text-secondary-foreground hover:bg-surface"
        >
          <MessageCircle className="size-4" />
          تعليق
        </button>
        <button
          type="button"
          onClick={() => void share().catch(() => undefined)}
          data-testid={`button-share-feed-post-${post.id}`}
          className="flex items-center justify-center gap-1.5 rounded-lg py-2.5 text-[12px] font-semibold text-secondary-foreground hover:bg-surface"
        >
          <Share2 className="size-4" />
          مشاركة
        </button>
      </div>
      {lightboxIndex !== null ? (
        <PostMediaLightbox
          images={images.map((src) => ({ src, alt: post.imageAlt }))}
          initialIndex={lightboxIndex}
          authorName={post.author}
          authorAvatarUrl={post.avatar}
          authorDetails={`${t(roleKey[post.role])} · ${post.location}`}
          dateLabel={timeLabel}
          likeCount={Number(liked)}
          commentCount={post.comments.length}
          shareCount={shareCount}
          likedByMe={liked}
          onLike={() => setLiked((value) => !value)}
          onComment={() => {
            void navigate({ to: "/posts/$postId", params: { postId: post.id } });
          }}
          onShare={() => void share().catch(() => undefined)}
          onClose={() => setLightboxIndex(null)}
        />
      ) : null}
    </article>
  );
}

export function ProfessionalFeed({
  hideTitle = false,
  feedFilter,
}: {
  hideTitle?: boolean;
  feedFilter?: FeedFilter;
}) {
  const { t } = useI18n();
  const { profession } = useProfession();
  const { state } = useQworxState();

  // Same feed for everyone — only the ordering is personalized.
  const allPosts = feedPosts;
  const sortedPosts = profession
    ? [...allPosts].sort(
        (a, b) =>
          feedPriority[profession].indexOf(a.role) - feedPriority[profession].indexOf(b.role),
      )
    : allPosts;
  const posts = feedFilter
    ? sortedPosts.filter((post) => {
        if (feedFilter === "workshops") return post.role === "workshop";
        if (feedFilter === "partnerships")
          return post.role === "worker" || post.role === "transporter";
        if (feedFilter === "materials") return post.role === "supplier";
        return true;
      })
    : sortedPosts;

  return (
    <section className={hideTitle ? "mt-4" : "mt-10"} data-testid="professional-feed">
      {!hideTitle ? (
        <h2 className="text-[17px] font-bold text-foreground">{t("feed.title")}</h2>
      ) : null}
      <div className="-mx-5 mt-4">
        {state?.profile ? <FeedComposer /> : null}
        {state?.feedPosts
          ?.filter((post) => {
            if (!feedFilter || feedFilter === "all") return true;
            const role = post.authorRole === "workshopOwner" ? "workshop" : post.authorRole;
            if (feedFilter === "workshops") return role === "workshop";
            if (feedFilter === "partnerships") return role === "worker" || role === "transporter";
            return role === "supplier";
          })
          .map((post) => (
            <ConnectedPostCard key={`cloud-${post.id}`} post={post} />
          ))}
        {posts.map((post) => (
          <PostCard key={post.id} post={post} />
        ))}
      </div>
    </section>
  );
}
