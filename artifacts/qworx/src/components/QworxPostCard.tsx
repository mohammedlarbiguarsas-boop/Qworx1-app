import { useRef, useState, type ChangeEvent } from "react";
import { Link } from "@tanstack/react-router";
import {
  Check,
  Heart,
  MessageCircle,
  MoreHorizontal,
  Phone,
  Pencil,
  Trash2,
  X,
} from "lucide-react";
import { useRequestUploadUrl } from "@workspace/api-client-react";

import { profileImageUrl } from "@/components/ProfileEditor";
import { useQworxState, type QworxState } from "@/lib/qworx";
import { uploadQworxMedia } from "@/lib/qworx-upload";

export type SharedPost = NonNullable<QworxState["feedPosts"]>[number];

export function ConnectedPostCard({ post }: { post: SharedPost }) {
  const { state, action } = useQworxState();
  const requestUploadUrl = useRequestUploadUrl();
  const [error, setError] = useState("");

  const run = async (
    kind: "togglePostLike" | "updatePost" | "deletePost",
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
      currentUserId={state?.profile?.id}
      onLike={() => {
        void run("togglePostLike").catch(() => undefined);
      }}
      onEdit={async (_, caption) => run("updatePost", { caption })}
      onEditImage={replaceImage}
      onDelete={(_, mode) => {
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
  onEdit,
  onEditImage,
  onDelete,
  error,
  busy = false,
}: {
  post: SharedPost;
  currentUserId?: string | undefined;
  onLike: (postId: string) => void;
  onEdit: (postId: string, caption: string) => Promise<void>;
  onEditImage: (file: File) => Promise<void>;
  onDelete: (postId: string, mode: "image" | "text" | "all") => void;
  error?: string;
  busy?: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [caption, setCaption] = useState(post.caption);
  const [menuOpen, setMenuOpen] = useState(false);
  const [localError, setLocalError] = useState("");
  const imageInput = useRef<HTMLInputElement>(null);
  const owner = currentUserId === post.workerId;
  const roleName =
    post.authorRole === "workshopOwner"
      ? "صاحب ورشة"
      : post.authorRole === "worker"
        ? "حرفي"
        : post.authorRole;
  const authorProfile = {
    to: "/profiles/$profileId" as const,
    params: { profileId: post.workerId },
    search: { role: post.authorRole },
  };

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
            {post.authorSpecialties.length
              ? ` · ${post.authorSpecialties.join(" · ")}`
              : ""}
            {post.authorCity ? ` · ${post.authorCity}` : ""}
          </p>
          <time
            className="text-[11px] text-muted-foreground"
            dateTime={post.createdAt}
            data-testid={`time-post-created-${post.id}`}
          >
            {new Date(post.createdAt).toLocaleString()}
          </time>
        </div>
        {owner ? (
          <div className="relative shrink-0">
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
                className="absolute end-0 top-10 z-20 w-48 border border-border bg-card py-1 shadow-lg"
              >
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
        ) : null}
      </header>

      {post.mediaUrl
        ? post.mediaType === "video"
          ? (
            <video
              src={profileImageUrl(post.mediaUrl)}
              controls
              playsInline
              className="block h-auto w-full bg-surface"
              data-testid={`video-post-media-${post.id}`}
            />
            )
          : (
            <img
              src={profileImageUrl(post.mediaUrl)}
              alt=""
              className="block h-auto w-full"
              data-testid={`img-post-media-${post.id}`}
            />
            )
        : null}

      {editing ? (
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
        <p
          className="whitespace-pre-wrap px-4 py-3 text-sm leading-relaxed text-secondary-foreground"
          data-testid={`text-post-caption-${post.id}`}
        >
          {post.caption}
        </p>
      ) : null}

      {(localError || error) ? (
        <p
          role="alert"
          className="px-4 pb-2 text-xs font-semibold text-destructive"
          data-testid={`status-post-error-${post.id}`}
        >
          {localError || error}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center gap-2 border-t border-border px-3 py-2.5">
        <button
          type="button"
          aria-pressed={post.likedByMe}
          disabled={busy}
          data-testid={`button-like-post-${post.id}`}
          onClick={() => onLike(post.id)}
          className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold transition-colors active:scale-[0.98] ${
            post.likedByMe
              ? "bg-rose-100 text-rose-700"
              : "text-secondary-foreground hover:bg-surface"
          }`}
        >
          <Heart className={`size-4 ${post.likedByMe ? "fill-current" : ""}`} />
          إعجاب · {post.likeCount}
        </button>
        <Link
          to="/post-comments/$postId"
          params={{ postId: post.id }}
          data-testid={`link-comments-post-${post.id}`}
          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-secondary-foreground transition-colors hover:bg-surface"
        >
          <MessageCircle className="size-4" />
          تعليق · {post.comments.length}
        </Link>
        {post.authorPhone && !owner ? (
          <>
            <a
              href={`tel:${post.authorPhone.replace(/\s/g, "")}`}
              data-testid={`link-call-post-author-${post.id}`}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-foreground hover:bg-surface"
            >
              <Phone className="size-3.5" /> اتصال
            </a>
            <a
              href={`sms:${post.authorPhone.replace(/\s/g, "")}`}
              data-testid={`link-message-post-author-${post.id}`}
              className="px-3 py-2 text-xs font-bold text-foreground hover:bg-surface"
            >
              مراسلة
            </a>
          </>
        ) : null}
      </div>
    </article>
  );
}
