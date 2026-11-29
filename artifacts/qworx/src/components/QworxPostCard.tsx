import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { useUser } from "@clerk/react";
import { Link } from "@tanstack/react-router";
import {
  Check,
  Heart,
  MessageCircle,
  MoreHorizontal,
  Pencil,
  Play,
  Share2,
  Trash2,
  X,
} from "lucide-react";
import { useRequestUploadUrl } from "@workspace/api-client-react";

import { profileImageUrl } from "@/components/ProfileEditor";
import { QworxCommentsSheet } from "@/components/QworxCommentsSheet";
import { PostMediaLightbox } from "@/components/PostMediaLightbox";
import { useQworxState, type QworxState } from "@/lib/qworx";
import { uploadQworxMedia } from "@/lib/qworx-upload";

export type SharedPost = NonNullable<QworxState["feedPosts"]>[number];

export function ConnectedPostCard({ post }: { post: SharedPost }) {
  const { action } = useQworxState();
  const { user } = useUser();
  const requestUploadUrl = useRequestUploadUrl();
  const [error, setError] = useState("");
  const isAuthor = user?.id === post.workerId;

  const run = async (
    kind: "togglePostLike" | "updatePost" | "deletePost" | "recordPostShare",
    data: Record<string, unknown> = {},
  ) => {
    setError("");
    try {
      await action.mutateAsync({
        data: { action: kind, data: { postId: post.id, ...data } },
      });
    } catch (cause) {
      setError("تعذر حفظ التغيير. تحقق من الاتصال ثم حاول مرة أخرى.");
      throw cause;
    }
  };

  const replaceImage = async (file: File) => {
    setError("");
    try {
      const mediaUrl = await uploadQworxMedia(file, () =>
        requestUploadUrl.mutateAsync({
          data: { name: file.name, size: file.size, contentType: file.type },
        }),
      );
      await run("updatePost", { mediaUrl, mediaType: "photo" });
    } catch (cause) {
      setError("تعذر رفع الصورة أو تحديث المنشور. حاول مرة أخرى.");
      throw cause;
    }
  };

  return (
    <QworxPostCard
      post={post}
      currentUserId={user?.id}
      onLike={() => {
        void run("togglePostLike").catch(() => undefined);
      }}
      onShare={async () => {
        const url = new URL(
          `${import.meta.env.BASE_URL}post-comments/${post.id}`,
          window.location.origin,
        ).toString();
        if (navigator.share) {
          try {
            await navigator.share({
              title: post.authorName,
              text: post.caption || "منشور على Qworx",
              url,
            });
          } catch (cause) {
            if ((cause as { name?: string })?.name === "AbortError") return;
            throw cause;
          }
        } else if (navigator.clipboard) {
          await navigator.clipboard.writeText(url);
        } else {
          throw new Error("Sharing unavailable");
        }
        await run("recordPostShare");
      }}
      onEdit={async (_, caption) => {
        if (!isAuthor) throw new Error("Only the post author may edit this post");
        return run("updatePost", { caption });
      }}
      onEditImage={async (file) => {
        if (!isAuthor) throw new Error("Only the post author may edit this post");
        return replaceImage(file);
      }}
      onDelete={(_, mode) => {
        if (!isAuthor) return;
        if (!window.confirm("هل تريد حذف المنشور بالكامل؟")) return;
        void run("deletePost", { mode }).catch(() => undefined);
      }}
      error={error}
      busy={action.isPending || requestUploadUrl.isPending}
    />
  );
}

export function QworxPostCard({
  post,
  currentUserId,
  onLike,
  onShare,
  onEdit,
  onEditImage,
  onDelete,
  error,
  busy = false,
}: {
  post: SharedPost;
  currentUserId?: string | undefined;
  onLike: (postId: string) => void;
  onShare: () => Promise<void>;
  onEdit: (postId: string, caption: string) => Promise<void>;
  onEditImage: (file: File) => Promise<void>;
  onDelete: (postId: string, mode: "image" | "text" | "all") => void;
  error?: string;
  busy?: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [caption, setCaption] = useState(post.caption);
  const [menuOpen, setMenuOpen] = useState(false);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [localError, setLocalError] = useState("");
  const imageInput = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const owner = currentUserId === post.workerId;
  const roleName =
    post.authorRole === "workshopOwner"
      ? "صاحب ورشة"
      : post.authorRole === "worker"
        ? "حرفي"
        : post.authorRole === "wood" || post.authorRole === "metal"
          ? "محترف"
          : post.authorRole;
  const authorProfile = {
    to: "/profiles/$profileId" as const,
    params: { profileId: post.workerId },
    search: { role: post.authorRole },
  };
  const words = post.caption.trim().split(/\s+/).filter(Boolean);
  const captionIsLong = words.length > 34;
  const canExpand = captionIsLong;
  const visibleCaption =
    expanded || !captionIsLong ? post.caption : `${words.slice(0, 34).join(" ")}…`;
  const postUrl = () =>
    new URL(
      `${import.meta.env.BASE_URL}post-comments/${post.id}`,
      window.location.origin,
    ).toString();
  const share = async () => {
    setLocalError("");
    try {
      await onShare();
    } catch {
      setLocalError("تعذرت مشاركة المنشور. حاول مرة أخرى.");
    }
  };
  const copyPostLink = async () => {
    try {
      await navigator.clipboard.writeText(postUrl());
      setMenuOpen(false);
    } catch {
      setLocalError("تعذر نسخ رابط المنشور.");
    }
  };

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

  useEffect(() => {
    if (owner) return;
    setMenuOpen(false);
    setEditing(false);
  }, [owner]);

  if (hidden) return null;

  const chooseImage = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/") || file.size > 5_000_000) {
      setLocalError("اختر صورة لا يتجاوز حجمها 5 ميغابايت.");
      return;
    }
    setLocalError("");
    try {
      await onEditImage(file);
      setMenuOpen(false);
    } catch {
      // The connected card surfaces upload and API errors above the post.
    }
  };

  const saveCaption = async () => {
    setLocalError("");
    try {
      await onEdit(post.id, caption.trim());
      setEditing(false);
    } catch {
      setLocalError("تعذر حفظ نص المنشور.");
    }
  };

  return (
    <article
      data-testid={`card-shared-post-${post.id}`}
      className="w-full border-b border-border bg-card"
    >
      <header className="flex items-center gap-3 px-4 py-3">
        <Link
          {...authorProfile}
          className="shrink-0 rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          data-testid={`link-post-avatar-${post.id}`}
          aria-label={`الملف الشخصي: ${post.authorName}`}
        >
          {post.authorAvatarUrl ? (
            <img
              src={profileImageUrl(post.authorAvatarUrl)}
              alt={post.authorName}
              className="size-11 rounded-full object-cover"
              data-testid={`img-post-author-${post.id}`}
            />
          ) : (
            <span
              className="flex size-11 items-center justify-center rounded-full bg-surface text-sm font-bold text-secondary-foreground"
              data-testid={`avatar-fallback-${post.id}`}
            >
              {post.authorName.slice(0, 1)}
            </span>
          )}
        </Link>
        <div className="min-w-0 flex-1">
          <Link
            {...authorProfile}
            className="block truncate text-sm font-bold text-foreground hover:underline"
            data-testid={`link-post-author-${post.id}`}
          >
            {post.authorName}
          </Link>
          <p
            className="truncate text-xs text-muted-foreground"
            data-testid={`text-post-author-details-${post.id}`}
          >
            {roleName}
            {post.authorSpecialties.length ? ` · ${post.authorSpecialties.join(" · ")}` : ""}
            {post.authorCity ? ` · ${post.authorCity}` : ""}
          </p>
          <time
            className="text-[11px] text-muted-foreground"
            dateTime={post.createdAt}
            data-testid={`time-post-created-${post.id}`}
          >
            {new Date(post.createdAt).toLocaleString("ar-DZ-u-nu-latn")}
          </time>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <div ref={menuRef} className="relative">
            <button
              type="button"
              aria-label="خيارات المنشور"
              aria-expanded={menuOpen}
              data-testid={`button-post-menu-${post.id}`}
              onClick={() => setMenuOpen((open) => !open)}
              className="flex size-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-surface focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
            >
              <MoreHorizontal className="size-5" />
            </button>
            {menuOpen ? (
              <div
                role="menu"
                data-testid={`menu-post-owner-${post.id}`}
                className="absolute end-0 top-10 z-20 w-48 rounded-xl border border-border bg-card py-1 shadow-lg"
              >
                {owner ? (
                  <>
                    <button
                      type="button"
                      role="menuitem"
                      disabled={busy}
                      data-testid={`button-edit-post-image-${post.id}`}
                      onClick={() => imageInput.current?.click()}
                      className="flex w-full items-center gap-2 px-3 py-2.5 text-start text-xs font-semibold hover:bg-surface disabled:opacity-50"
                    >
                      <Pencil className="size-4" /> تعديل الصورة
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      data-testid={`button-edit-post-${post.id}`}
                      onClick={() => {
                        setCaption(post.caption);
                        setEditing(true);
                        setMenuOpen(false);
                      }}
                      className="flex w-full items-center gap-2 px-3 py-2.5 text-start text-xs font-semibold hover:bg-surface"
                    >
                      <Pencil className="size-4" /> تعديل المنشور
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      data-testid={`button-delete-post-${post.id}`}
                      onClick={() => {
                        setMenuOpen(false);
                        onDelete(post.id, "all");
                      }}
                      className="flex w-full items-center gap-2 px-3 py-2.5 text-start text-xs font-semibold text-destructive hover:bg-destructive/10"
                    >
                      <Trash2 className="size-4" /> حذف المنشور بالكامل
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      role="menuitem"
                      data-testid={`button-copy-post-link-${post.id}`}
                      onClick={() => void copyPostLink()}
                      className="w-full px-3 py-2.5 text-start text-xs font-semibold hover:bg-surface"
                    >
                      نسخ رابط المنشور
                    </button>
                  </>
                )}
                <button
                  type="button"
                  role="menuitem"
                  data-testid={`button-hide-post-menu-${post.id}`}
                  onClick={() => {
                    setHidden(true);
                    setMenuOpen(false);
                  }}
                  className="w-full px-3 py-2.5 text-start text-xs font-semibold hover:bg-surface"
                >
                  إخفاء المنشور
                </button>
              </div>
            ) : null}
            <input
              ref={imageInput}
              type="file"
              accept="image/*"
              className="sr-only"
              data-testid={`input-edit-post-image-${post.id}`}
              onChange={(event) => void chooseImage(event)}
            />
          </div>
        </div>
      </header>

      {editing && owner ? (
        <div className="space-y-2 px-4 py-3">
          <textarea
            value={caption}
            onChange={(event) => setCaption(event.target.value)}
            maxLength={1000}
            aria-label="نص المنشور"
            data-testid={`input-edit-post-caption-${post.id}`}
            className="min-h-20 w-full resize-y border border-border bg-background p-3 text-sm outline-none focus:border-foreground"
          />
          <div className="flex gap-2">
            <button
              type="button"
              disabled={(!caption.trim() && !post.mediaUrl) || busy}
              onClick={() => void saveCaption()}
              data-testid={`button-save-post-${post.id}`}
              className="inline-flex items-center gap-1.5 bg-foreground px-4 py-2 text-xs font-bold text-background disabled:opacity-50"
            >
              <Check className="size-3.5" /> حفظ
            </button>
            <button
              type="button"
              onClick={() => {
                setCaption(post.caption);
                setEditing(false);
                setLocalError("");
              }}
              data-testid={`button-cancel-edit-post-${post.id}`}
              className="inline-flex items-center gap-1.5 border border-border px-4 py-2 text-xs font-bold"
            >
              <X className="size-3.5" /> إلغاء
            </button>
          </div>
        </div>
      ) : post.caption ? (
        <div className="px-4 pb-3 pt-1">
          <p
            className="whitespace-pre-wrap break-words text-sm leading-7 text-[#39372f]"
            data-testid={`text-post-caption-${post.id}`}
          >
            {visibleCaption}
            {canExpand ? (
              <button
                type="button"
                onClick={() => setExpanded((value) => !value)}
                aria-expanded={expanded}
                data-testid={`button-expand-post-caption-${post.id}`}
                className="inline px-1 font-bold text-[#806148] hover:underline"
              >
                {expanded ? "عرض أقل" : "المزيد"}
              </button>
            ) : null}
          </p>
        </div>
      ) : null}

      {post.mediaUrl ? (
        post.mediaType === "video" ? (
          <Link
            to="/reels"
            search={{ postId: post.id }}
            data-testid={`link-post-reel-${post.id}`}
            aria-label={`مشاهدة فيديو ${post.authorName} في Reels`}
            className="relative block w-full bg-black"
          >
            <video
              src={profileImageUrl(post.mediaUrl)}
              muted
              playsInline
              preload="metadata"
              aria-hidden="true"
              className="block h-auto max-h-[78vh] w-full object-contain"
              data-testid={`video-post-thumbnail-${post.id}`}
            />
            <span className="absolute inset-0 flex items-center justify-center">
              <span className="flex size-14 items-center justify-center rounded-full bg-black/55 text-white">
                <Play className="size-6 fill-current" />
              </span>
            </span>
          </Link>
        ) : (
          <button
            type="button"
            onClick={() => setLightboxOpen(true)}
            data-testid={`button-post-media-${post.id}`}
            aria-label={`عرض صورة منشور ${post.authorName}`}
            className="block w-full text-start"
          >
            <img
              src={profileImageUrl(post.mediaUrl)}
              alt={`صورة منشور ${post.authorName}`}
              className="block h-auto max-h-[78vh] w-full object-contain"
              data-testid={`img-post-media-${post.id}`}
            />
          </button>
        )
      ) : null}

      {localError || error ? (
        <p
          role="alert"
          className="px-4 pb-2 text-xs font-semibold text-destructive"
          data-testid={`status-post-error-${post.id}`}
        >
          {localError || error}
        </p>
      ) : null}

      <div
        className="flex items-center justify-between px-4 py-2 text-[11px] text-[#81786d]"
        data-testid={`post-totals-${post.id}`}
      >
        <span>{post.likeCount} إعجاب</span>
        <span className="flex items-center gap-3">
          <span>{post.comments.length} تعليق</span>
          <span>{post.shareCount} مشاركة</span>
        </span>
      </div>
      <div className="mx-4 border-t border-[#eee6dc]" />
      <div className="grid grid-cols-3 px-2 py-1">
        <button
          type="button"
          aria-pressed={post.likedByMe}
          disabled={busy}
          data-testid={`button-like-post-${post.id}`}
          onClick={() => onLike(post.id)}
          className={`flex items-center justify-center gap-1.5 rounded-lg py-2.5 text-xs font-bold transition-colors active:scale-[0.98] ${post.likedByMe ? "text-[#ad5144]" : "text-[#71685d] hover:bg-[#f5f0e9]"}`}
        >
          <Heart className={`size-4 ${post.likedByMe ? "fill-current" : ""}`} />
          إعجاب
        </button>
        <button
          type="button"
          onClick={() => setCommentsOpen(true)}
          aria-haspopup="dialog"
          data-testid={`button-comments-post-${post.id}`}
          className="flex items-center justify-center gap-1.5 rounded-lg py-2.5 text-xs font-bold text-[#71685d] transition-colors hover:bg-[#f5f0e9]"
        >
          <MessageCircle className="size-4" />
          تعليق
        </button>
        <button
          type="button"
          onClick={() => void share()}
          disabled={busy}
          data-testid={`button-share-post-${post.id}`}
          className="flex items-center justify-center gap-1.5 rounded-lg py-2.5 text-xs font-bold text-[#71685d] transition-colors hover:bg-[#f5f0e9] disabled:opacity-50"
        >
          <Share2 className="size-4" /> مشاركة
        </button>
      </div>
      {commentsOpen ? <QworxCommentsSheet post={post} open onOpenChange={setCommentsOpen} /> : null}
      {lightboxOpen && post.mediaUrl ? (
        <PostMediaLightbox
          images={[
            {
              src: profileImageUrl(post.mediaUrl),
              alt: `صورة منشور ${post.authorName}`,
            },
          ]}
          authorName={post.authorName}
          authorAvatarUrl={profileImageUrl(post.authorAvatarUrl)}
          authorDetails={roleName}
          dateLabel={new Date(post.createdAt).toLocaleDateString("ar-u-nu-latn")}
          likeCount={post.likeCount}
          commentCount={post.comments.length}
          shareCount={post.shareCount}
          likedByMe={post.likedByMe}
          onLike={() => onLike(post.id)}
          onComment={() => setCommentsOpen(true)}
          onShare={share}
          onClose={() => setLightboxOpen(false)}
        />
      ) : null}
    </article>
  );
}
