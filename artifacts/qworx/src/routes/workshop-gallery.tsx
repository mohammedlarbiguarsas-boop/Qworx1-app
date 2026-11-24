import { createFileRoute, Link } from "@tanstack/react-router";
import {
  getGetPublicWorkshopGalleryQueryKey,
  useGetPublicWorkshopGallery,
  type PublicWorkshopGalleryItem,
} from "@workspace/api-client-react";
import { Image as ImageIcon, RefreshCw, Video } from "lucide-react";

import { profileImageUrl } from "@/components/ProfileEditor";

export const Route = createFileRoute("/workshop-gallery")({
  head: () => ({
    meta: [
      { title: "معرض أعمال الورش — Qworx" },
      { name: "description", content: "اكتشف أعمال الورش والحرفيين على شبكة Qworx." },
    ],
  }),
  component: PublicWorkshopGalleryPage,
});

const roleLabels: Record<string, string> = {
  workshopOwner: "صاحب ورشة",
  worker: "حرفي",
  sewing: "ورشة خياطة",
  wood: "متخصص خشب",
  metal: "متخصص معادن",
  showroom: "معرض أثاث",
};

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("ar-DZ", {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(date);
}

function GalleryCard({ item }: { item: PublicWorkshopGalleryItem }) {
  const authorAvatar = profileImageUrl(item.authorAvatarUrl);
  const mediaUrl = profileImageUrl(item.mediaUrl);
  const roleLabel = roleLabels[item.authorRole] ?? "محترف";
  return (
    <article
      data-testid={`card-public-gallery-item-${item.id}`}
      className="overflow-hidden rounded-2xl border border-border bg-card shadow-[var(--shadow-soft)]"
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-surface">
        {item.mediaType === "video" ? (
          <video
            src={mediaUrl}
            controls
            playsInline
            preload="metadata"
            aria-label={`فيديو عمل ${item.authorName}`}
            data-testid={`video-public-gallery-item-${item.id}`}
            className="size-full object-cover"
          />
        ) : (
          <img
            src={mediaUrl}
            alt={item.caption || `عمل من ${item.authorName}`}
            loading="lazy"
            data-testid={`img-public-gallery-item-${item.id}`}
            className="size-full object-cover transition-transform duration-300 hover:scale-[1.02]"
          />
        )}
        <span className="absolute end-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-background/90 px-2.5 py-1.5 text-[10px] font-bold text-foreground backdrop-blur">
          {item.mediaType === "video" ? (
            <Video className="size-3.5" />
          ) : (
            <ImageIcon className="size-3.5" />
          )}
          {item.mediaType === "video" ? "فيديو" : "صورة"}
        </span>
      </div>
      <div className="p-4">
        <p
          className="text-[13px] leading-6 text-foreground"
          data-testid={`text-public-gallery-caption-${item.id}`}
        >
          {item.caption || "عمل جديد من شبكة Qworx"}
        </p>
        <div className="mt-3 flex items-center gap-3 border-t border-border pt-3">
          {authorAvatar ? (
            <img
              src={authorAvatar}
              alt=""
              loading="lazy"
              className="size-10 rounded-full bg-surface object-cover"
            />
          ) : (
            <span
              aria-hidden="true"
              className="flex size-10 items-center justify-center rounded-full bg-primary/10 text-sm font-extrabold text-primary"
            >
              {item.authorName.trim().slice(0, 1) || "Q"}
            </span>
          )}
          <div className="min-w-0 flex-1">
            <p
              className="truncate text-xs font-extrabold"
              data-testid={`text-public-gallery-author-${item.id}`}
            >
              {item.authorName}
            </p>
            <p
              className="mt-1 truncate text-[10px] text-muted-foreground"
              data-testid={`text-public-gallery-role-${item.id}`}
            >
              {roleLabel}
              {item.authorCity ? ` · ${item.authorCity}` : ""}
            </p>
          </div>
          <time
            dateTime={item.createdAt}
            className="shrink-0 text-[9px] text-muted-foreground"
            data-testid={`text-public-gallery-date-${item.id}`}
          >
            {formatDate(item.createdAt)}
          </time>
        </div>
        {item.authorSpecialties.length ? (
          <div
            className="mt-3 flex flex-wrap gap-1.5"
            data-testid={`list-public-gallery-specialties-${item.id}`}
          >
            {item.authorSpecialties.map((specialty) => (
              <span
                key={specialty}
                className="rounded-full bg-surface px-2.5 py-1 text-[9px] font-semibold text-secondary-foreground"
              >
                {specialty}
              </span>
            ))}
          </div>
        ) : null}
      </div>
    </article>
  );
}

function PublicWorkshopGalleryPage() {
  const query = useGetPublicWorkshopGallery({
    query: { queryKey: getGetPublicWorkshopGalleryQueryKey() },
  });
  const items = query.data?.items ?? [];

  return (
    <main dir="rtl" lang="ar" className="min-h-[100dvh] bg-background pb-12">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-5 sm:px-6">
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-[.2em] text-primary">
              Qworx · شبكة الحرف
            </p>
            <h1
              className="mt-1 text-xl font-extrabold tracking-tight sm:text-2xl"
              data-testid="text-public-gallery-title"
            >
              معرض أعمال الورش
            </h1>
            <p className="mt-1 text-xs text-muted-foreground">
              منتجات وأعمال مختارة من الورش والمعارض.
            </p>
          </div>
          <Link
            to="/"
            data-testid="link-public-gallery-home"
            className="shrink-0 rounded-xl border border-border px-4 py-2.5 text-xs font-bold text-foreground transition-colors hover:bg-surface"
          >
            الرئيسية
          </Link>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        {query.isLoading ? (
          <section
            aria-label="تحميل معرض الأعمال"
            data-testid="loading-public-gallery"
            className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
          >
            {Array.from({ length: 6 }, (_, index) => (
              <div key={index} className="overflow-hidden rounded-2xl border border-border bg-card">
                <div className="aspect-[4/3] animate-pulse bg-surface" />
                <div className="space-y-3 p-4">
                  <div className="h-3 w-3/4 animate-pulse rounded bg-surface" />
                  <div className="h-10 animate-pulse rounded-xl bg-surface" />
                </div>
              </div>
            ))}
          </section>
        ) : query.isError ? (
          <section
            role="alert"
            data-testid="error-public-gallery"
            className="mx-auto max-w-md rounded-3xl border border-border bg-card p-7 text-center"
          >
            <p className="text-sm font-extrabold">تعذر تحميل معرض الأعمال</p>
            <p className="mt-2 text-xs leading-5 text-muted-foreground">
              تحقق من الاتصال ثم أعد المحاولة.
            </p>
            <button
              type="button"
              onClick={() => void query.refetch()}
              data-testid="button-retry-public-gallery"
              className="mt-4 inline-flex items-center justify-center gap-2 rounded-xl bg-foreground px-4 py-3 text-xs font-bold text-background"
            >
              <RefreshCw className="size-4" />
              إعادة المحاولة
            </button>
          </section>
        ) : items.length ? (
          <section
            aria-label="المنتجات والأعمال المختارة"
            data-testid="section-public-gallery-items"
            className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3"
          >
            {items.map((item) => (
              <GalleryCard key={item.id} item={item} />
            ))}
          </section>
        ) : (
          <section
            data-testid="empty-public-gallery"
            className="mx-auto max-w-md rounded-3xl border border-dashed border-border bg-card px-6 py-12 text-center"
          >
            <ImageIcon className="mx-auto size-8 text-muted-foreground" />
            <h2 className="mt-3 text-sm font-extrabold">لا توجد أعمال منشورة بعد</h2>
            <p className="mt-2 text-xs leading-5 text-muted-foreground">
              ستظهر هنا المنتجات التي اختارت الورش والمعارض عرضها.
            </p>
          </section>
        )}
      </div>
    </main>
  );
}
