import { useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { Edit3, Heart, MessageCircle, Phone, Send } from "lucide-react";
import { profileImageUrl } from "@/components/ProfileEditor";
import { PostDeleteOptions } from "@/components/PostDeleteOptions";
import { useQworxState, type QworxState } from "@/lib/qworx";

export type SharedPost = NonNullable<QworxState["feedPosts"]>[number];

export function ConnectedPostCard({ post }: { post: SharedPost }) {
  const { state, action } = useQworxState();
  const [error, setError] = useState("");
  const run = async (kind: "togglePostLike" | "addPostComment" | "updatePost" | "deletePost", data: Record<string, unknown> = {}) => {
    setError("");
    try {
      await action.mutateAsync({ data: { action: kind, data: { postId: post.id, ...data } } });
    } catch {
      setError("تعذر حفظ التغيير. حاول مرة أخرى.");
      throw new Error("Post action failed");
    }
  };
  return <div>
    <QworxPostCard post={post} currentUserId={state?.profile?.id}
      onLike={() => { void run("togglePostLike").catch(() => {}); }}
      onComment={async (_, body) => { await run("addPostComment", { body }); }}
      onEdit={async (_, caption) => { await run("updatePost", { caption }); }}
      onDelete={(_, mode) => {
        if (mode === "all" && !window.confirm("هل تريد حذف المنشور بالكامل؟")) return;
        void run("deletePost", { mode }).catch(() => {});
      }} />
    {error ? <p role="alert" className="mt-2 text-xs text-destructive">{error}</p> : null}
  </div>;
}

export function QworxPostCard({
  post,
  currentUserId,
  onLike,
  onComment,
  onEdit,
  onDelete,
}: {
  post: SharedPost;
  currentUserId?: string | undefined;
  onLike: (postId: string) => void;
  onComment: (postId: string, body: string) => Promise<void>;
  onEdit: (postId: string, caption: string) => Promise<void>;
  onDelete: (postId: string, mode: "image" | "text" | "all") => void;
}) {
  const [showComments, setShowComments] = useState(false);
  const [comment, setComment] = useState("");
  const [editing, setEditing] = useState(false);
  const [caption, setCaption] = useState(post.caption);
  const [busy, setBusy] = useState(false);
  const owner = currentUserId === post.workerId;
  const roleName = post.authorRole === "workshopOwner" ? "صاحب ورشة" : post.authorRole === "worker" ? "حرفي" : post.authorRole;

  const submitComment = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const body = comment.trim();
    if (!body) return;
    setBusy(true);
    try {
      await onComment(post.id, body);
      setComment("");
      setShowComments(true);
    } catch { /* Error is displayed by the connected card. */ }
    finally { setBusy(false); }
  };

  return (
    <article data-testid={`card-shared-post-${post.id}`} className="overflow-hidden rounded-3xl bg-card shadow-sm">
      <header className="flex items-center gap-3 p-4">
        <img src={profileImageUrl(post.authorAvatarUrl) || "/favicon.ico"} alt={post.authorName} className="size-11 rounded-full object-cover" data-testid={`img-post-author-${post.id}`} />
        <div className="min-w-0 flex-1">
          {post.authorRole === "worker"
            ? <Link to="/artisan/workers/$workerId" params={{ workerId: post.workerId }} className="block truncate text-sm font-bold" data-testid={`link-post-author-${post.id}`}>{post.authorName}</Link>
            : <p className="truncate text-sm font-bold" data-testid={`text-post-author-${post.id}`}>{post.authorName}</p>}
          <p className="truncate text-xs text-muted-foreground">{roleName}{post.authorSpecialties.length ? ` · ${post.authorSpecialties.join(" · ")}` : ""}{post.authorCity ? ` · ${post.authorCity}` : ""}</p>
          <time className="text-[11px] text-muted-foreground">{new Date(post.createdAt).toLocaleString()}</time>
        </div>
        {owner ? (
          <div className="flex items-center gap-1">
            <button type="button" aria-label="تعديل المنشور" data-testid={`button-edit-post-${post.id}`} onClick={() => { setCaption(post.caption); setEditing((value) => !value); }} className="flex size-9 items-center justify-center rounded-full bg-surface"><Edit3 className="size-4" /></button>
            <PostDeleteOptions hasImage={!!post.mediaUrl} hasText={!!post.caption.trim()} label="حذف المنشور" onDelete={(mode) => onDelete(post.id, mode)} />
          </div>
        ) : null}
      </header>
      {post.mediaUrl ? post.mediaType === "video"
        ? <video src={profileImageUrl(post.mediaUrl)} controls playsInline className="max-h-[420px] w-full bg-black object-contain" />
        : <img src={profileImageUrl(post.mediaUrl)} alt="" className="max-h-[420px] w-full object-cover" data-testid={`img-post-media-${post.id}`} />
        : null}
      {editing ? (
        <div className="space-y-2 px-4 py-3">
          <textarea value={caption} onChange={(event) => setCaption(event.target.value)} maxLength={1000} className="min-h-20 w-full rounded-xl border border-border bg-background p-3 text-sm" />
          <button type="button" disabled={!caption.trim() || busy} onClick={async () => {
            setBusy(true);
            try { await onEdit(post.id, caption.trim()); setEditing(false); }
            catch { /* Error is displayed by the connected card. */ }
            finally { setBusy(false); }
          }} className="rounded-xl bg-foreground px-4 py-2 text-xs font-bold text-background">حفظ</button>
          <button type="button" onClick={() => setEditing(false)} className="ms-2 rounded-xl bg-surface px-4 py-2 text-xs font-bold">إلغاء</button>
        </div>
      ) : post.caption ? <p className="whitespace-pre-wrap px-4 py-3 text-sm leading-relaxed">{post.caption}</p> : null}
      <div className="flex flex-wrap items-center gap-2 border-t border-border p-3">
        <button type="button" aria-pressed={post.likedByMe} data-testid={`button-like-post-${post.id}`} onClick={() => onLike(post.id)} className={`inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-bold ${post.likedByMe ? "bg-rose-100 text-rose-700" : "bg-surface"}`}>
          <Heart className={`size-4 ${post.likedByMe ? "fill-current" : ""}`} /> إعجاب · {post.likeCount}
        </button>
        <button type="button" aria-expanded={showComments} data-testid={`button-comments-post-${post.id}`} onClick={() => setShowComments((value) => !value)} className="inline-flex items-center gap-1.5 rounded-full bg-surface px-3 py-2 text-xs font-bold">
          <MessageCircle className="size-4" /> تعليق · {post.comments.length}
        </button>
        {post.authorPhone && !owner ? (
          <>
            <a href={`tel:${post.authorPhone.replace(/\s/g, "")}`} data-testid={`link-call-post-author-${post.id}`} className="inline-flex items-center gap-1 rounded-full bg-foreground px-3 py-2 text-xs font-bold text-background"><Phone className="size-3.5" />اتصال</a>
            <a href={`sms:${post.authorPhone.replace(/\s/g, "")}`} data-testid={`link-message-post-author-${post.id}`} className="rounded-full bg-surface px-3 py-2 text-xs font-bold">مراسلة</a>
          </>
        ) : null}
      </div>
      {showComments ? (
        <div className="space-y-3 border-t border-border bg-surface/40 p-4">
          {post.comments.map((item) => <div key={item.id} data-testid={`comment-${item.id}`} className="text-xs"><strong>{item.authorName}</strong><p className="mt-1 text-secondary-foreground">{item.body}</p></div>)}
          <form onSubmit={submitComment} className="flex gap-2">
            <input value={comment} onChange={(event) => setComment(event.target.value)} maxLength={1000} aria-label="اكتب تعليقاً" placeholder="اكتب تعليقاً…" className="h-10 min-w-0 flex-1 rounded-xl border border-border bg-background px-3 text-xs" />
            <button type="submit" disabled={!comment.trim() || busy} aria-label="إرسال التعليق" className="flex size-10 items-center justify-center rounded-xl bg-foreground text-background disabled:opacity-50"><Send className="size-4" /></button>
          </form>
        </div>
      ) : null}
    </article>
  );
}
