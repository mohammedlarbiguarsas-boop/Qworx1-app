import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect } from "react";
import { Clapperboard, MessageCircle, Play, UserRound } from "lucide-react";

import workSampleVideo from "@/assets/work-sample-loop.mp4";
import { QworxBottomNav } from "@/components/QworxBottomNav";
import { profileImageUrl } from "@/components/ProfileEditor";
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

const roleLabels: Record<string, string> = {
  worker: "حرفي",
  supplier: "مورد",
  showroom: "معرض",
  workshopOwner: "صاحب ورشة",
  workshop: "ورشة",
  customer: "زبون",
};

function ReelsPage() {
  const { dir } = useI18n();
  const { postId } = Route.useSearch();
  const { state } = useQworxState();
  const videos = [
    ...(state?.feedPosts ?? [])
      .filter((post) => post.mediaType === "video" && !!post.mediaUrl)
      .map((post) => ({ ...post, isDemo: false })),
    ...feedPosts
      .filter((post) => post.media === "video")
      .map((post) => ({
        id: post.id,
        workerId: post.profileId,
        authorName: post.author,
        authorAvatarUrl: post.avatar,
        authorRole: post.role,
        authorCity: post.location,
        authorPhone: post.phone,
        authorSpecialties: [],
        caption: post.captionText ?? "",
        mediaUrl: workSampleVideo,
        mediaType: "video",
        isSponsored: post.promo === "sponsored",
        isDemo: true,
      })),
  ];
  const selectedVideoExists = !!postId && videos.some((post) => post.id === postId);
  useEffect(() => {
    if (!postId || !selectedVideoExists) return;
    document.getElementById(`reel-${postId}`)?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
  }, [postId, selectedVideoExists]);

  return (
    <div dir={dir} className="min-h-screen bg-background pb-24">
      <main className="mx-auto max-w-md px-4 pb-6 pt-4">
        <div className="mb-4 flex items-center gap-2">
          <Clapperboard className="size-5" />
          <h1 className="text-lg font-extrabold">Reels</h1>
        </div>
        {videos.length ? (
          <div className="space-y-5">
            {videos.map((post) => (
              <article
                key={post.id}
                id={`reel-${post.id}`}
                data-testid={`reel-post-${post.id}`}
                className="overflow-hidden rounded-3xl border border-border bg-card shadow-sm"
              >
                <div className="relative bg-black">
                  <video
                    src={profileImageUrl(post.mediaUrl ?? "")}
                    controls
                    playsInline
                    autoPlay={post.id === postId}
                    muted={post.id === postId}
                    loop
                    preload="metadata"
                    className="max-h-[65dvh] min-h-64 w-full object-contain"
                    aria-label={`فيديو ${post.authorName}`}
                  />
                  <span className="pointer-events-none absolute left-3 top-3 flex size-8 items-center justify-center rounded-full bg-black/50 text-white">
                    <Play className="size-4 fill-current" />
                  </span>
                  {post.isSponsored ? (
                    <span className="absolute right-3 top-3 rounded-full bg-amber-500 px-2.5 py-1 text-[10px] font-extrabold text-black">
                      إعلان
                    </span>
                  ) : null}
                  {post.isDemo ? (
                    <span className="absolute left-3 top-3 rounded-full bg-white/90 px-2.5 py-1 text-[10px] font-bold text-black">
                      مثال
                    </span>
                  ) : null}
                </div>
                <div className="flex items-start gap-3 p-3">
                  {post.authorAvatarUrl ? (
                    <img
                      src={profileImageUrl(post.authorAvatarUrl)}
                      alt=""
                      className="size-10 rounded-full object-cover"
                    />
                  ) : (
                    <span className="flex size-10 items-center justify-center rounded-full bg-surface">
                      <UserRound className="size-5" />
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <strong className="block truncate text-sm">{post.authorName}</strong>
                    <span className="text-[10px] text-muted-foreground">
                      {roleLabels[post.authorRole] ?? post.authorRole}
                      {post.authorCity ? ` · ${post.authorCity}` : ""}
                    </span>
                    {post.caption ? (
                      <p className="mt-2 whitespace-pre-wrap text-sm">{post.caption}</p>
                    ) : null}
                  </div>
                  <Link
                    to="/messages"
                    search={{ profileId: post.workerId }}
                    aria-label={`مراسلة ${post.authorName}`}
                    className="flex size-9 shrink-0 items-center justify-center rounded-full bg-surface"
                  >
                    <MessageCircle className="size-4" />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="rounded-3xl border border-dashed border-border px-5 py-16 text-center">
            <Clapperboard className="mx-auto size-8 text-muted-foreground" />
            <p className="mt-3 text-sm font-semibold">لا توجد فيديوهات منشورة بعد.</p>
            <p className="mt-1 text-xs text-muted-foreground">
              ستظهر هنا فيديوهات الحرفيين والموردين والمعارض، وكذلك المحتوى المعلّم كإعلان.
            </p>
          </div>
        )}
      </main>
      <QworxBottomNav active="reels" />
    </div>
  );
}
