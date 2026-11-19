import { useEffect, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  BadgeCheck,
  Bookmark,
  Box,
  Briefcase,
  Eye,
  Factory,
  ImagePlus,
  MapPin,
  Pin,
  Play,
  Share2,
  Sofa,
  Truck,
  User,
  Video,
} from "lucide-react";

import { useI18n } from "@/lib/i18n";
import { useQworxState } from "@/lib/qworx";
import { ConnectedPostCard } from "@/components/QworxPostCard";
import { PostMediaLightbox } from "@/components/PostMediaLightbox";
import { QworxContentComposer, type QworxComposerMode } from "@/components/QworxContentComposer";
import {
  contextAction,
  contextActionKey,
  feedPosts,
  roleKey,
  type ContextAction,
  type FeedPost,
} from "@/lib/feed";
import { feedPriority, useProfession } from "@/lib/profession";
import {
  supplierPostsAsFeedPosts,
  useSupplierFavorites,
  useSupplierPosts,
} from "@/lib/supplier-local";

const contextIcon: Record<ContextAction, typeof Box> = {
  requestMaterials: Box,
  contactHire: Briefcase,
  requestTransport: Truck,
  visitWorkshop: Factory,
  viewProducts: Sofa,
};
const SAVED_POSTS_KEY = "qworx.saved.posts.v1";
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
            value === filter ? "bg-foreground text-background" : "bg-surface text-secondary-foreground"
          }`}
        >
          {t(`feed.filter.${filter}` as const)}
        </button>
      ))}
    </div>
  );
}

export function FeedComposer() {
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
          aria-label="اكتب منشوراً"
          data-testid="input-feed-composer"
          onClick={() => openComposer("post")}
          className="flex h-[54px] min-w-0 flex-1 items-center rounded-[20px] border-[3px] border-[#24221e] bg-card px-4 text-start text-sm font-semibold text-[#898176] shadow-[0_3px_0_#24221e] transition-transform active:translate-y-0.5 active:shadow-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#806148]"
        >
          شارك عملاً أو فكرة…
        </button>
        <div className="relative shrink-0">
          <button
            type="button"
            aria-expanded={menuOpen}
            aria-label="إضافة صورة أو فيديو"
            data-testid="button-feed-add-media"
            onClick={() => setMenuOpen((value) => !value)}
            className="flex size-[54px] items-center justify-center rounded-full border-[3px] border-[#24221e] bg-[#f1e8dc] text-[#4f4334] shadow-[0_3px_0_#24221e] transition-transform active:translate-y-0.5 active:shadow-none hover:bg-[#e9ddcd] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#806148]"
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

export function PostCard({ post, saveAsPost = false }: { post: FeedPost; saveAsPost?: boolean }) {
  const { t, formatDate, locale } = useI18n();
  const navigate = useNavigate();
  const [savedLocally, setSavedLocally] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [liked, setLiked] = useState(false);
  const { isFavorite, toggleFavorite, ready: favoritesReady } = useSupplierFavorites();
  const images = post.images.length ? post.images : [post.image];
  const saved = saveAsPost ? savedLocally : post.role === "supplier" ? isFavorite(post.profileId) : savedLocally;
  useEffect(() => {
    if (!saveAsPost) return;
    try {
      const ids = JSON.parse(localStorage.getItem(SAVED_POSTS_KEY) ?? "[]") as string[];
      setSavedLocally(ids.includes(post.id));
    } catch {
      setSavedLocally(false);
    }
  }, [post.id, saveAsPost]);
  const toggleSaved = () => {
    if (saveAsPost) {
      const nextSaved = !savedLocally;
      setSavedLocally(nextSaved);
      try {
        const ids = JSON.parse(localStorage.getItem(SAVED_POSTS_KEY) ?? "[]") as string[];
        const nextIds = nextSaved ? [...new Set([...ids, post.id])] : ids.filter((id) => id !== post.id);
        localStorage.setItem(SAVED_POSTS_KEY, JSON.stringify(nextIds));
      } catch {
        // Keep the button responsive for this session if browser storage is unavailable.
      }
    }
    else if (post.role === "supplier") toggleFavorite(post.profileId);
    else setSavedLocally((value) => !value);
  };

  const ContextIcon = contextIcon[contextAction[post.role]];
  const savesCount = post.saves + (saved ? 1 : 0);
  const caption = post.captionText ?? t(post.captionKey);
  const captionWords = caption.trim().split(/\s+/).filter(Boolean);
  const captionIsLong = captionWords.length > 34;
  const visibleCaption = expanded || !captionIsLong ? caption : `${captionWords.slice(0, 34).join(" ")}…`;
  const publishedDate = post.publishedAt ? new Date(post.publishedAt) : null;
  const timeLabel =
    publishedDate && !Number.isNaN(publishedDate.getTime())
      ? t("supplier.publishedOn", { date: formatDate(publishedDate) })
      : t(post.timeKey, { count: post.timeCount });

  const share = () => {
    if (typeof navigator !== "undefined" && navigator.share) {
      void navigator
        .share({ title: post.author, text: post.captionText ?? t(post.captionKey) })
        .catch(() => {});
    }
  };

  return (
    <article
      data-testid={`card-catalog-post-${post.id}`}
      className="w-full overflow-hidden border-b border-border bg-card"
    >
      <div className="flex items-start gap-3 px-4 pt-4">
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
          <div className="flex items-center gap-1.5">
            <Link
              to="/suppliers/$supplierId"
              params={{ supplierId: post.profileId }}
              className="truncate text-[14.5px] font-bold text-foreground"
            >
              {post.author}
            </Link>
            {post.verified ? (
              <BadgeCheck
                aria-label={t("supplier.verified")}
                className="size-[15px] shrink-0 text-primary"
              />
            ) : null}
          </div>
          <p className="mt-0.5 truncate text-[12px] font-medium text-muted-foreground">
            {t(roleKey[post.role])}
          </p>
          <p className="mt-0.5 flex items-center gap-1 truncate text-[11.5px] text-muted-foreground">
            <MapPin className="size-3 shrink-0" />
            {post.location}
            <span aria-hidden>·</span>
            {timeLabel}
          </p>
        </div>
        {post.isDemo ? (
          <span className="shrink-0 rounded-full bg-surface px-2 py-1 text-[10px] font-semibold text-muted-foreground">
            {t("supplier.demoDataBadge")}
          </span>
        ) : null}
        {post.promo ? (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-surface px-2.5 py-1 text-[10.5px] font-semibold text-muted-foreground">
            <Pin className="size-3" />
            {t(post.promo === "sponsored" ? "feed.sponsored" : "feed.featured")}
          </span>
        ) : null}
      </div>

      <div className="px-4 pt-3">
        <p className="text-[13.5px] leading-relaxed text-secondary-foreground">
          {visibleCaption}
          {expanded ? <span className="block pt-2">{post.descriptionText ?? t(post.descriptionKey)}</span> : null}
        </p>
        {captionIsLong || post.descriptionText || post.descriptionKey ? (
          <button
            type="button"
            onClick={() => setExpanded((value) => !value)}
            data-testid={`button-expand-catalog-post-${post.id}`}
            className="mt-1 text-[12.5px] font-semibold text-muted-foreground"
          >
            {t(expanded ? "feed.less" : "feed.more")}
          </button>
        ) : null}
      </div>

      {post.media === "video" ? (
        <Link
          to="/reels"
          search={{ postId: post.id }}
          data-testid={`link-catalog-post-reel-${post.id}`}
          aria-label={`مشاهدة فيديو ${post.author} في Reels`}
          className="relative mt-3 block w-full transition-opacity active:opacity-90"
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
          className={`mt-3 grid w-full gap-1 bg-[#f3eee7] ${
            images.length === 1 ? "grid-cols-1" : "grid-cols-2"
          }`}
          data-testid={`grid-catalog-post-media-${post.id}`}
        >
          {images.slice(0, 4).map((src, index) => (
            <button
              key={`${src}-${index}`}
              type="button"
              onClick={() => setLightboxIndex(index)}
              aria-label={`عرض الصورة ${index + 1} من ${images.length}`}
              data-testid={`button-catalog-post-image-${post.id}-${index}`}
              className={`relative block w-full overflow-hidden bg-[#f3eee7] ${
                images.length === 1 ? "max-h-[78vh]" : "aspect-square"
              }`}
            >
              <img
                src={src}
                alt={post.imageAlt}
                loading="lazy"
                className={
                  images.length === 1
                    ? "block h-auto max-h-[78vh] w-full object-contain"
                    : "h-full w-full object-contain"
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

      {post.supplierProduct ? (
        <Link
          to="/posts/$postId"
          params={{ postId: post.id }}
          data-testid={`link-feed-product-${post.id}`}
          className="mx-4 mt-3 flex items-center gap-3 rounded-2xl border border-border p-2.5"
        >
          <img
            src={post.supplierProduct.image}
            alt=""
            className="size-14 shrink-0 rounded-xl object-cover"
          />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[12.5px] font-bold text-foreground">
              {post.supplierProduct.name ??
                (post.supplierProduct.nameKey
                  ? t(post.supplierProduct.nameKey)
                  : t("supplier.productDetails"))}
            </p>
            <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
              {post.supplierProduct.price !== undefined && !post.supplierProduct.priceHidden
                ? `${new Intl.NumberFormat(locale).format(post.supplierProduct.price)} ${t("supplier.currency")}${post.supplierProduct.priceUnit ? ` / ${post.supplierProduct.priceUnit}` : ""}`
                : t("supplier.contactForPrice")}
            </p>
          </div>
          <span className="shrink-0 text-[11px] font-bold text-primary">
            {t("supplier.viewProduct")}
          </span>
        </Link>
      ) : null}

      <div className="flex items-center gap-3 px-4 pt-3 text-[11.5px] font-medium text-muted-foreground">
        <span className="inline-flex items-center gap-1">
          <Eye className="size-[13px]" />
          {t("feed.views", { count: post.views })}
        </span>
        <span className="inline-flex items-center gap-1">
          <Bookmark className="size-[13px]" />
          {t("feed.saves", { count: savesCount })}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2 px-3 pb-4 pt-3">
        <button
          type="button"
          onClick={toggleSaved}
          disabled={!saveAsPost && post.role === "supplier" && !favoritesReady}
          aria-pressed={saved}
          data-testid={`button-save-feed-post-${post.id}`}
          className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[12.5px] font-semibold transition-colors duration-200 active:scale-[0.98] ${
            saved ? "bg-primary text-primary-foreground" : "bg-surface text-secondary-foreground"
          }`}
        >
          <Bookmark className={`size-[15px] ${saved ? "fill-current" : ""}`} />
          {t(saveAsPost
            ? saved ? "feed.action.postSaved" : "feed.action.savePost"
            : saved
              ? post.role === "supplier" ? "supplier.saved" : "feed.action.saved"
              : post.role === "supplier" ? "supplier.save" : "feed.action.save")}
        </button>

        <button
          type="button"
          onClick={share}
          data-testid={`button-share-feed-post-${post.id}`}
          className="inline-flex items-center gap-1.5 rounded-full bg-surface px-3.5 py-2 text-[12.5px] font-semibold text-secondary-foreground active:scale-[0.98]"
        >
          <Share2 className="size-[15px]" />
          {t("feed.action.share")}
        </button>

        <Link
          to="/suppliers/$supplierId"
          params={{ supplierId: post.profileId }}
          data-testid={`link-view-feed-profile-${post.id}`}
          className="inline-flex items-center gap-1.5 rounded-full bg-surface px-3.5 py-2 text-[12.5px] font-semibold text-secondary-foreground active:scale-[0.98]"
        >
          <User className="size-[15px]" />
          {t("feed.action.viewProfile")}
        </Link>

        {post.role === "supplier" ? (
          <a
            href={`tel:${post.phone.replace(/\s/g, "")}`}
            data-testid={`link-contact-feed-post-${post.id}`}
            className="inline-flex items-center gap-1.5 rounded-full bg-foreground px-3.5 py-2 text-[12.5px] font-semibold text-background active:scale-[0.98]"
          >
            <ContextIcon className="size-[15px]" />
            {t("supplier.contact")}
          </a>
        ) : post.phone ? (
          <a
            href={`tel:${post.phone.replace(/\s/g, "")}`}
            data-testid={`link-contact-feed-post-${post.id}`}
            className="inline-flex items-center gap-1.5 rounded-full bg-foreground px-3.5 py-2 text-[12.5px] font-semibold text-background active:scale-[0.98]"
          >
            <ContextIcon className="size-[15px]" />
            {t(contextActionKey[contextAction[post.role]])}
          </a>
        ) : null}
      </div>
      {lightboxIndex !== null ? (
        <PostMediaLightbox
          images={images.map((src) => ({ src, alt: post.imageAlt }))}
          initialIndex={lightboxIndex}
          authorName={post.author}
          authorAvatarUrl={post.avatar}
          authorDetails={`${t(roleKey[post.role])} · ${post.location}`}
          dateLabel={timeLabel}
          likeCount={liked ? 1 : 0}
          commentCount={post.comments.length}
          shareCount={0}
          likedByMe={liked}
          onLike={() => setLiked((value) => !value)}
          onComment={() => {
            void navigate({ to: "/posts/$postId", params: { postId: post.id } });
          }}
          onShare={share}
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
  const { posts: localSupplierPosts } = useSupplierPosts();

  // Same feed for everyone — only the ordering is personalized.
  const allPosts = [...supplierPostsAsFeedPosts(localSupplierPosts), ...feedPosts];
  const sortedPosts = profession
    ? [...allPosts].sort(
        (a, b) =>
          feedPriority[profession].indexOf(a.role) - feedPriority[profession].indexOf(b.role),
      )
    : allPosts;
  const posts = feedFilter
    ? sortedPosts.filter((post) => {
        if (feedFilter === "workshops") return post.role === "workshop";
        if (feedFilter === "partnerships") return post.role === "worker" || post.role === "transporter";
        if (feedFilter === "materials") return post.role === "supplier";
        return true;
      })
    : sortedPosts;

  return (
    <section className={hideTitle ? "mt-4" : "mt-10"} data-testid="professional-feed">
      {!hideTitle ? <h2 className="text-[17px] font-bold text-foreground">{t("feed.title")}</h2> : null}
      <div className="-mx-5 mt-4">
        {state?.profile ? <FeedComposer /> : null}
        {state?.feedPosts?.filter((post) => {
          if (!feedFilter || feedFilter === "all") return true;
          const role = post.authorRole === "workshopOwner" ? "workshop" : post.authorRole;
          if (feedFilter === "workshops") return role === "workshop";
          if (feedFilter === "partnerships") return role === "worker" || role === "transporter";
          return role === "supplier";
        }).map((post) => (
        <ConnectedPostCard key={`cloud-${post.id}`} post={post} />
        ))}
        {posts.map((post) => (
          <PostCard key={post.id} post={post} />
        ))}
      </div>
    </section>
  );
}
