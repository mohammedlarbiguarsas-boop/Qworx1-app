import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Bookmark,
  BadgeCheck,
  Briefcase,
  ChevronLeft,
  Clock,
  FileText,
  MapPin,
  MessageCircle,
  Phone,
  Play,
  Send,
  Share2,
  Star,
  Truck,
  UserPlus,
  Store,
} from "lucide-react";

import { useI18n } from "@/lib/i18n";
import { latinDigitLocale } from "@/lib/number-format";
import { supplierPostsAsFeedPosts, useSupplierPosts } from "@/lib/supplier-local";
import { PostMediaLightbox } from "@/components/PostMediaLightbox";
import {
  detailActionKey,
  detailActions,
  getPost,
  relatedPosts,
  roleKey,
  saveActions,
  type DetailAction,
} from "@/lib/feed";

export const Route = createFileRoute("/posts/$postId")({
  head: () => ({
    meta: [
      { title: "Post Details — Qworx Professional Feed" },
      {
        name: "description",
        content:
          "Full details of a furniture industry post: publisher profile, photos, description, professional actions, rating and professional comments.",
      },
      { property: "og:title", content: "Post Details — Qworx Professional Feed" },
      {
        property: "og:description",
        content:
          "Publisher profile, photos, description, professional actions and comments for a furniture industry post.",
      },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ params }) => ({ postId: params.postId, post: getPost(params.postId) ?? null }),
  component: PostDetails,
});

const actionIcon: Record<DetailAction, typeof Phone> = {
  contactSupplier: Phone,
  requestQuote: FileText,
  saveSupplier: Bookmark,
  contactWorker: Phone,
  viewPortfolio: Briefcase,
  inviteToWork: UserPlus,
  saveWorker: Bookmark,
  contactDriver: Truck,
  requestTransport: FileText,
  saveTransporter: Bookmark,
  contactWorkshop: Phone,
  viewWorkshop: Store,
  contactShowroom: Phone,
  viewProducts: Store,
  save: Bookmark,
  share: Share2,
};

function initials(name: string) {
  return name
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
}

function PostDetails() {
  const { postId, post: staticPost } = Route.useLoaderData();
  const { t, dir, formatDate, locale } = useI18n();
  const { posts: localSupplierPosts, ready } = useSupplierPosts();
  const post =
    staticPost ??
    supplierPostsAsFeedPosts(localSupplierPosts).find((candidate) => candidate.id === postId) ??
    null;
  const [index, setIndex] = useState(0);
  const [zoom, setZoom] = useState(false);
  const [liked, setLiked] = useState(false);
  const [shareCount, setShareCount] = useState(0);
  const [saved, setSaved] = useState(false);
  const [comment, setComment] = useState("");

  if (!post) {
    return (
      <div dir={dir} className="min-h-screen bg-background">
        <main className="mx-auto max-w-md px-5 pt-14">
          <Link
            to="/"
            aria-label={t("post.back")}
            className="flex size-11 items-center justify-center rounded-full bg-card"
            style={{ boxShadow: "var(--shadow-soft)" }}
          >
            <ChevronLeft className="size-[18px] text-foreground rtl:rotate-180" />
          </Link>
          <p className="mt-6 rounded-2xl bg-card p-4 text-sm text-secondary-foreground">
            {t(ready ? "supplier.postUnavailable" : "supplier.loading")}
          </p>
        </main>
      </div>
    );
  }

  const related = relatedPosts(post);
  const galleryImages = post.images.length ? post.images : [post.image];
  const postDateLabel = post.publishedAt
    ? t("supplier.publishedOn", { date: formatDate(new Date(post.publishedAt)) })
    : t(post.timeKey, { count: post.timeCount });

  const sharePost = async () => {
    const url = window.location.href;
    if (navigator.share) {
      await navigator.share({ title: post.author, text: post.captionText ?? t(post.captionKey), url });
    } else if (navigator.clipboard) {
      await navigator.clipboard.writeText(url);
    }
    setShareCount((count) => count + 1);
  };

  return (
    <div dir={dir} className="min-h-screen bg-background">
      <main className="mx-auto max-w-md px-5 pt-14 pb-16">
        <Link
          to="/"
          aria-label={t("post.back")}
          className="flex size-11 items-center justify-center rounded-full bg-card transition-transform active:scale-95"
          style={{ boxShadow: "var(--shadow-soft)" }}
        >
          <ChevronLeft className="size-[18px] text-foreground rtl:rotate-180" />
        </Link>

        <header className="mt-5 flex items-center gap-3.5">
          <div className="flex size-14 shrink-0 items-center justify-center rounded-full bg-surface text-[15px] font-bold text-secondary-foreground">
            {initials(post.author)}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h1 className="truncate text-[18px] font-extrabold text-foreground">{post.author}</h1>
              {post.verified && <BadgeCheck className="size-[17px] shrink-0 text-primary" />}
            </div>
            <p className="mt-1 flex flex-wrap items-center gap-1.5 text-[12px] font-medium text-muted-foreground">
              <span className="rounded-full bg-surface px-2.5 py-1 text-[11px] font-semibold text-secondary-foreground">
                {t(roleKey[post.role])}
              </span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="size-[13px]" />
                {post.location}
              </span>
              <span>
                ·{" "}
                {post.publishedAt
                  ? t("supplier.publishedOn", {
                      date: formatDate(new Date(post.publishedAt)),
                    })
                  : t(post.timeKey, { count: post.timeCount })}
              </span>
            </p>
          </div>
        </header>

        {/* Media */}
        <section className="mt-6">
          {post.media === "video" ? (
            <Link
              to="/reels"
              search={{ postId: post.id }}
              aria-label={`مشاهدة فيديو ${post.author} في ${t("nav.reels")}`}
              data-testid={`link-post-details-reel-${post.id}`}
              className="relative block overflow-hidden rounded-3xl bg-black"
            >
              <img
                src={post.image}
                alt={post.imageAlt}
                className="aspect-[4/3] w-full object-contain"
              />
              <span className="absolute inset-0 flex items-center justify-center">
                <span className="flex size-14 items-center justify-center rounded-full bg-black/55 text-white">
                  <Play className="size-6 fill-current" />
                </span>
              </span>
            </Link>
          ) : (
            <div
              className={`grid gap-1 overflow-hidden rounded-3xl bg-[#f3eee7] ${
                galleryImages.length === 1 ? "grid-cols-1" : "grid-cols-2"
              }`}
              data-testid={`grid-post-details-media-${post.id}`}
            >
              {galleryImages.slice(0, 4).map((src, imageIndex) => (
                <button
                  key={`${src}-${imageIndex}`}
                  type="button"
                  onClick={() => {
                    setIndex(imageIndex);
                    setZoom(true);
                  }}
                  className={`relative block w-full overflow-hidden bg-[#f3eee7] ${
                    galleryImages.length === 1 ? "max-h-[78vh]" : "aspect-square"
                  }`}
                  aria-label={`عرض الصورة ${imageIndex + 1} من ${galleryImages.length}`}
                >
                  <img
                    src={src}
                    alt={post.imageAlt}
                    loading={imageIndex === 0 ? "eager" : "lazy"}
                    width={1024}
                    height={768}
                    className={
                      galleryImages.length === 1
                        ? "block h-auto max-h-[78vh] w-full object-contain"
                        : "h-full w-full object-contain"
                    }
                  />
                  {imageIndex === 3 && galleryImages.length > 4 ? (
                    <span className="absolute inset-0 flex items-center justify-center bg-black/55 text-2xl font-bold text-white">
                      +{galleryImages.length - 4}
                    </span>
                  ) : null}
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Description */}
        <section className="mt-6">
          <p className="text-[14px] leading-relaxed text-secondary-foreground">
            {post.descriptionText ?? t(post.descriptionKey)}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {post.hashtags.map((tag) => (
              <span key={tag} className="text-[12.5px] font-semibold text-primary">
                {tag}
              </span>
            ))}
          </div>
        </section>

        {post.isDemo ? (
          <p className="mt-3 rounded-xl bg-surface px-3 py-2 text-[11px] text-muted-foreground">
            {t("supplier.demoDataBadge")}
          </p>
        ) : null}

        {post.supplierProduct ? (
          <section
            data-testid="supplier-linked-product-detail"
            className="mt-6 rounded-3xl bg-card p-4"
            style={{ boxShadow: "var(--shadow-soft)" }}
          >
            <h2 className="text-[16px] font-extrabold text-foreground">
              {post.supplierProduct.name ??
                (post.supplierProduct.nameKey
                  ? t(post.supplierProduct.nameKey)
                  : t("supplier.productDetails"))}
            </h2>
            <p className="mt-1 text-[12px] font-medium text-muted-foreground">
              {post.supplierProduct.category ??
                (post.supplierProduct.categoryKey ? t(post.supplierProduct.categoryKey) : "")}
            </p>
            <img
              src={post.supplierProduct.image}
              alt={post.supplierProduct.name ?? post.author}
              className="mt-3 max-h-64 w-full rounded-2xl object-cover"
            />
            <p className="mt-3 text-[13px] font-bold text-foreground">
              {post.supplierProduct.price !== undefined && !post.supplierProduct.priceHidden
                ? `${new Intl.NumberFormat(latinDigitLocale(locale)).format(post.supplierProduct.price)} ${t("supplier.currency")}${post.supplierProduct.priceUnit ? ` / ${post.supplierProduct.priceUnit}` : ""}`
                : t("supplier.contactForPrice")}
            </p>
            {post.supplierProduct.description ? (
              <p className="mt-2 text-[13px] leading-relaxed text-secondary-foreground">
                {post.supplierProduct.description}
              </p>
            ) : null}
            {post.supplierProduct.details ? (
              <p className="mt-2 rounded-xl bg-surface p-3 text-[12px] leading-relaxed text-secondary-foreground">
                {post.supplierProduct.details}
              </p>
            ) : null}
            <Link
              to="/suppliers/$supplierId"
              params={{ supplierId: post.profileId }}
              className="mt-3 inline-flex rounded-full bg-surface px-4 py-2.5 text-[12px] font-bold text-secondary-foreground"
            >
              {t("supplier.supplierProfile")}
            </Link>
          </section>
        ) : null}

        {/* Actions */}
        <section className="mt-7 grid grid-cols-2 gap-2.5">
          {detailActions[post.role].map((action, i) => {
            const Icon = actionIcon[action];
            const isSave = saveActions.includes(action);
            const active = isSave && saved;
            const primary = i === 0;
            const isPhone = Icon === Phone || Icon === Truck;
            const label = t(active ? "post.action.saved" : detailActionKey[action]);
            const className = `flex items-center justify-center gap-2 rounded-2xl py-3.5 text-[13.5px] font-semibold transition-all duration-200 active:scale-[0.98] ${
              primary
                ? "bg-primary text-primary-foreground"
                : active
                  ? "bg-primary text-primary-foreground"
                  : "bg-card text-foreground"
            }`;
            const style = primary ? undefined : { boxShadow: "var(--shadow-soft)" };

            if (primary && isPhone) {
              return (
                <a
                  key={action}
                  href={`tel:${post.phone.replace(/\s/g, "")}`}
                  className={className}
                  style={style}
                >
                  <Icon className="size-4" />
                  {label}
                </a>
              );
            }
            return (
              <button
                key={action}
                type="button"
                onClick={isSave ? () => setSaved((s) => !s) : undefined}
                className={className}
                style={style}
              >
                <Icon className={`size-4 ${active ? "fill-current" : ""}`} />
                {label}
              </button>
            );
          })}
        </section>

        {/* Professional information */}
        <section id="post-comments" className="mt-10">
          <h2 className="text-[17px] font-bold text-foreground">{t("post.info")}</h2>
          <div
            className="mt-4 rounded-2xl bg-card px-4 py-4"
            style={{ boxShadow: "var(--shadow-soft)" }}
          >
            <dl className="grid grid-cols-2 gap-x-4 gap-y-4">
              <div>
                <dt className="text-[11px] font-medium text-muted-foreground">
                  {t("post.rating")}
                </dt>
                <dd className="mt-1 flex items-center gap-1.5 text-[15px] font-bold text-foreground">
                  <Star className="size-4 fill-current text-primary" />
                  {post.rating.toFixed(1)}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] font-medium text-muted-foreground">{t("post.jobs")}</dt>
                <dd className="mt-1 flex items-center gap-1.5 text-[15px] font-bold text-foreground">
                  <Briefcase className="size-4 text-secondary-foreground" />
                  {post.jobs}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] font-medium text-muted-foreground">
                  {t("post.responseTime")}
                </dt>
                <dd className="mt-1 flex items-center gap-1.5 text-[13.5px] font-semibold text-foreground">
                  <Clock className="size-4 text-secondary-foreground" />
                  {t(post.responseKey)}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] font-medium text-muted-foreground">
                  {t("post.verified")}
                </dt>
                <dd
                  className={`mt-1 flex items-center gap-1.5 text-[13.5px] font-semibold ${
                    post.verified ? "text-foreground" : "text-muted-foreground"
                  }`}
                >
                  <BadgeCheck
                    className={`size-4 ${post.verified ? "text-primary" : "text-muted-foreground"}`}
                  />
                  {post.verified ? t("post.verified") : "—"}
                </dd>
              </div>
            </dl>
          </div>
        </section>

        {/* Related posts */}
        <section className="mt-10">
          <h2 className="text-[17px] font-bold text-foreground">{t("post.related")}</h2>
          <div className="mt-4 space-y-3">
            {related.map((rp) => (
              <Link
                key={rp.id}
                to="/posts/$postId"
                params={{ postId: rp.id }}
                className="flex items-center gap-3.5 rounded-2xl bg-card p-3 transition-transform active:scale-[0.99]"
                style={{ boxShadow: "var(--shadow-soft)" }}
              >
                <img
                  src={rp.image}
                  alt={rp.imageAlt}
                  loading="lazy"
                  width={200}
                  height={200}
                  className="size-16 shrink-0 rounded-xl object-cover"
                />
                <div className="min-w-0">
                  <p className="truncate text-[13.5px] font-bold text-foreground">{rp.author}</p>
                  <p className="mt-0.5 text-[11.5px] font-medium text-muted-foreground">
                    {t(roleKey[rp.role])} · {rp.location}
                  </p>
                  <p className="mt-1 line-clamp-1 text-[12px] text-secondary-foreground">
                    {t(rp.captionKey)}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* Comments */}
        <section className="mt-10">
          <h2 className="text-[17px] font-bold text-foreground">{t("post.comments")}</h2>
          <div className="mt-4 space-y-3">
            {post.comments.map((c) => (
              <div
                key={c.id}
                className="flex gap-3 rounded-2xl bg-card px-4 py-3.5"
                style={{ boxShadow: "var(--shadow-soft)" }}
              >
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-surface text-[12px] font-bold text-secondary-foreground">
                  {initials(c.author)}
                </span>
                <div className="min-w-0">
                  <p className="text-[13px] font-bold text-foreground">
                    {c.author}
                    <span className="ms-1.5 text-[11.5px] font-medium text-muted-foreground">
                      {t(roleKey[c.role])} · {t(c.timeKey, { count: c.timeCount })}
                    </span>
                  </p>
                  <p className="mt-1 text-[13px] leading-relaxed text-secondary-foreground">
                    {t(c.bodyKey)}
                  </p>
                </div>
              </div>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              setComment("");
            }}
            className="mt-4 flex items-center gap-2 rounded-2xl bg-card px-3 py-2"
            style={{ boxShadow: "var(--shadow-soft)" }}
          >
            <MessageCircle className="size-4 shrink-0 text-muted-foreground" />
            <input
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder={t("post.commentPlaceholder")}
              className="min-w-0 flex-1 bg-transparent py-2 text-[13px] text-foreground outline-none placeholder:text-muted-foreground"
            />
            <button
              type="submit"
              aria-label={t("post.send")}
              className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground transition-transform active:scale-95"
            >
              <Send className="size-4 rtl:rotate-180" />
            </button>
          </form>
        </section>
      </main>

      {zoom ? (
        <PostMediaLightbox
          images={galleryImages.map((src) => ({ src, alt: post.imageAlt }))}
          initialIndex={index}
          authorName={post.author}
          authorAvatarUrl={post.avatar}
          authorDetails={t(roleKey[post.role])}
          dateLabel={postDateLabel}
          likeCount={liked ? 1 : 0}
          commentCount={post.comments.length}
          shareCount={shareCount}
          likedByMe={liked}
          onLike={() => setLiked((value) => !value)}
          onComment={() => {
            window.setTimeout(
              () => document.getElementById("post-comments")?.scrollIntoView({ behavior: "smooth" }),
              0,
            );
          }}
          onShare={sharePost}
          onClose={() => setZoom(false)}
        />
      ) : null}
    </div>
  );
}
