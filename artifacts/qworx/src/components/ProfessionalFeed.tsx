import { useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  BadgeCheck,
  Bookmark,
  Box,
  Briefcase,
  Eye,
  Factory,
  MapPin,
  Pin,
  Play,
  Share2,
  Sofa,
  Truck,
  User,
} from "lucide-react";

import { useI18n } from "@/lib/i18n";
import {
  contextAction,
  contextActionKey,
  feedPosts,
  roleKey,
  type ContextAction,
  type FeedPost,
} from "@/lib/feed";
import { feedPriority, useProfession } from "@/lib/profession";

const contextIcon: Record<ContextAction, typeof Box> = {
  requestMaterials: Box,
  contactHire: Briefcase,
  requestTransport: Truck,
  visitWorkshop: Factory,
  viewProducts: Sofa,
};

export function PostCard({ post }: { post: FeedPost }) {
  const { t } = useI18n();
  const [saved, setSaved] = useState(false);
  const [expanded, setExpanded] = useState(false);

  const ContextIcon = contextIcon[contextAction[post.role]];
  const savesCount = post.saves + (saved ? 1 : 0);

  const share = () => {
    if (typeof navigator !== "undefined" && navigator.share) {
      void navigator.share({ title: post.author, text: t(post.captionKey) }).catch(() => {});
    }
  };

  return (
    <article
      className="overflow-hidden rounded-3xl bg-card"
      style={{ boxShadow: "var(--shadow-soft)" }}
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
            {t(post.timeKey, { count: post.timeCount })}
          </p>
        </div>
        {post.promo ? (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-surface px-2.5 py-1 text-[10.5px] font-semibold text-muted-foreground">
            <Pin className="size-3" />
            {t(post.promo === "sponsored" ? "feed.sponsored" : "feed.featured")}
          </span>
        ) : null}
      </div>

      <Link
        to="/posts/$postId"
        params={{ postId: post.id }}
        className="mt-3 block px-3 transition-transform active:scale-[0.99]"
      >
        <div className="relative overflow-hidden rounded-2xl">
          <img
            src={post.image}
            alt={post.imageAlt}
            loading="lazy"
            width={1024}
            height={768}
            className="aspect-[4/3] w-full object-cover"
          />
          {post.media === "video" ? (
            <>
              <span className="absolute inset-0 flex items-center justify-center">
                <span className="flex size-14 items-center justify-center rounded-full bg-background/80 backdrop-blur-sm">
                  <Play className="size-6 fill-foreground text-foreground rtl:rotate-180" />
                </span>
              </span>
              <span className="absolute bottom-3 end-3 rounded-md bg-foreground/70 px-2 py-[3px] text-[11px] font-semibold text-background">
                {post.videoDuration}
              </span>
            </>
          ) : null}
        </div>
      </Link>

      <div className="px-4 pt-3">
        <p className="text-[13.5px] leading-relaxed text-secondary-foreground">
          {t(post.captionKey)}
          {expanded ? <span className="block pt-2">{t(post.descriptionKey)}</span> : null}
        </p>
        <button
          type="button"
          onClick={() => setExpanded((e) => !e)}
          className="mt-1 text-[12.5px] font-semibold text-muted-foreground"
        >
          {t(expanded ? "feed.less" : "feed.more")}
        </button>
      </div>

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
          onClick={() => setSaved((s) => !s)}
          className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[12.5px] font-semibold transition-colors duration-200 active:scale-[0.98] ${
            saved ? "bg-primary text-primary-foreground" : "bg-surface text-secondary-foreground"
          }`}
        >
          <Bookmark className={`size-[15px] ${saved ? "fill-current" : ""}`} />
          {t(saved ? "feed.action.saved" : "feed.action.save")}
        </button>

        <button
          type="button"
          onClick={share}
          className="inline-flex items-center gap-1.5 rounded-full bg-surface px-3.5 py-2 text-[12.5px] font-semibold text-secondary-foreground active:scale-[0.98]"
        >
          <Share2 className="size-[15px]" />
          {t("feed.action.share")}
        </button>

        <Link
          to="/suppliers/$supplierId"
          params={{ supplierId: post.profileId }}
          className="inline-flex items-center gap-1.5 rounded-full bg-surface px-3.5 py-2 text-[12.5px] font-semibold text-secondary-foreground active:scale-[0.98]"
        >
          <User className="size-[15px]" />
          {t("feed.action.viewProfile")}
        </Link>

        <button
          type="button"
          className="inline-flex items-center gap-1.5 rounded-full bg-foreground px-3.5 py-2 text-[12.5px] font-semibold text-background active:scale-[0.98]"
        >
          <ContextIcon className="size-[15px]" />
          {t(contextActionKey[contextAction[post.role]])}
        </button>
      </div>
    </article>
  );
}

export function ProfessionalFeed() {
  const { t } = useI18n();
  const { profession } = useProfession();

  // Same feed for everyone — only the ordering is personalized.
  const posts = profession
    ? [...feedPosts].sort(
        (a, b) =>
          feedPriority[profession].indexOf(a.role) - feedPriority[profession].indexOf(b.role),
      )
    : feedPosts;

  return (
    <section className="mt-10">
      <h2 className="text-[17px] font-bold text-foreground">{t("feed.title")}</h2>
      <div className="mt-4 space-y-4">
        {posts.map((post) => (
          <PostCard key={post.id} post={post} />
        ))}
      </div>
    </section>
  );
}
