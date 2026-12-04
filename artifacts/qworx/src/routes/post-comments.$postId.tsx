import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Pencil, Send, Trash2 } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { Form, FormControl, FormField, FormItem } from "@/components/ui/form";
import { Textarea } from "@/components/ui/textarea";
import { QworxBottomNav } from "@/components/QworxBottomNav";
import { PostMediaLightbox } from "@/components/PostMediaLightbox";
import { profileImageUrl } from "@/components/ProfileEditor";
import { useI18n } from "@/lib/i18n";
import { useQworxState } from "@/lib/qworx";

type CommentDraft = { body: string };

export const Route = createFileRoute("/post-comments/$postId")({
  component: PostCommentsPage,
});

function PostCommentsPage() {
  const { postId } = Route.useParams();
  const { dir, formatDate, t } = useI18n();
  const { state, isLoading, isError, action } = useQworxState(undefined, { postId });
  const post = state?.feedPosts?.find((item) => item.id === postId);
  const currentUserId = state?.profile?.id;
  const isPostOwner = !!currentUserId && currentUserId === post?.workerId;

  const form = useForm<CommentDraft>({ defaultValues: { body: "" } });
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [error, setError] = useState("");
  const [editingCommentId, setEditingCommentId] = useState("");
  const [editingBody, setEditingBody] = useState("");
  const pending = action.isPending;

  const likePostFromLightbox = () => {
    if (!post) return;
    void action
      .mutateAsync({ data: { action: "togglePostLike", data: { postId: post.id } } })
      .catch(() => setError("تعذر تسجيل الإعجاب. حاول مرة أخرى."));
  };

  const sharePostFromLightbox = async () => {
    if (!post) return;
    const url = new URL(`${import.meta.env.BASE_URL}post-comments/${post.id}`, window.location.origin).toString();
    if (navigator.share) {
      await navigator.share({ title: post.authorName, text: post.caption, url });
    } else if (navigator.clipboard) {
      await navigator.clipboard.writeText(url);
    }
    await action.mutateAsync({ data: { action: "recordPostShare", data: { postId: post.id } } });
  };

  const sendComment = async ({ body }: CommentDraft) => {
    if (!post || !body.trim()) return;
    setError("");
    try {
      await action.mutateAsync({
        data: {
          action: "addPostComment",
          data: {
            postId: post.id,
            body: body.trim(),
          },
        },
      });
      form.reset({ body: "" });
    } catch {
      setError("تعذر إرسال التعليق. حاول مرة أخرى.");
    }
  };

  const editComment = async (commentId: string) => {
    setError("");
    try {
      await action.mutateAsync({
        data: { action: "editPostComment", data: { commentId, body: editingBody.trim() } },
      });
      setEditingCommentId("");
    } catch {
      setError("تعذر تعديل التعليق. حاول مرة أخرى.");
    }
  };

  const deleteComment = async (commentId: string) => {
    if (!window.confirm("هل تريد حذف هذا التعليق؟")) return;
    setError("");
    try {
      await action.mutateAsync({ data: { action: "deletePostComment", data: { commentId } } });
    } catch {
      setError("تعذر حذف التعليق. حاول مرة أخرى.");
    }
  };

  if (isLoading) {
    return <main dir={dir} className="mx-auto min-h-screen max-w-2xl p-8 text-center text-sm text-muted-foreground">جارٍ تحميل التعليقات…</main>;
  }

  if (isError || !post) {
    return (
      <main dir={dir} className="mx-auto min-h-screen max-w-2xl p-8 text-center">
        <p role="alert" className="text-sm text-muted-foreground">تعذر العثور على المنشور أو تحميله.</p>
        <Link to="/" className="mt-4 inline-flex items-center gap-2 text-sm font-bold">
          <ArrowRight className="size-4 rtl:rotate-180" /> الرئيسية
        </Link>
      </main>
    );
  }

  return (
    <main dir={dir} className="mx-auto min-h-screen max-w-2xl bg-background pb-24">
      <header className="flex items-center gap-3 border-b border-border px-4 py-3">
        <Link to="/" aria-label="العودة إلى الرئيسية" className="flex size-9 items-center justify-center rounded-full bg-surface">
          <ArrowRight className="size-4 rtl:rotate-180" />
        </Link>
        <div>
          <h1 className="text-base font-extrabold">التعليقات</h1>
          <p className="text-xs text-muted-foreground">{post.comments.length} تعليق</p>
        </div>
      </header>

      <article className="border-b border-border">
        <div className="flex items-center gap-3 px-4 py-3">
          <Link to="/profiles/$profileId" params={{ profileId: post.workerId }} search={{ role: post.authorRole }} aria-label={`الانتقال إلى ملف ${post.authorName}`}>
            <img src={profileImageUrl(post.authorAvatarUrl) || "/favicon.ico"} alt={post.authorName} className="size-10 rounded-full object-cover" />
          </Link>
          <div className="min-w-0">
            <Link to="/profiles/$profileId" params={{ profileId: post.workerId }} search={{ role: post.authorRole }} className="block truncate text-sm font-bold">{post.authorName}</Link>
            <time className="text-xs text-muted-foreground">{formatDate(new Date(post.createdAt))}</time>
          </div>
        </div>
        {post.caption ? <p className="whitespace-pre-wrap px-4 pb-3 text-sm leading-relaxed">{post.caption}</p> : null}
        {post.mediaUrl ? post.mediaType === "video" ? (
          <Link
            to="/reels"
            search={{ postId: post.id }}
            data-testid={`link-comment-post-reel-${post.id}`}
            className="relative block bg-black"
            aria-label={`مشاهدة فيديو ${post.authorName} في ${t("nav.reels")}`}
          >
            <video
              src={profileImageUrl(post.mediaUrl)}
              muted
              playsInline
              preload="metadata"
              aria-hidden="true"
              className="max-h-[70vh] w-full object-contain"
            />
            <span className="absolute inset-0 flex items-center justify-center">
              <span className="flex size-14 items-center justify-center rounded-full bg-black/55 text-white">
                <span className="text-xl">▶</span>
              </span>
            </span>
          </Link>
        ) : (
          <button
            type="button"
            onClick={() => setLightboxOpen(true)}
            data-testid={`button-comment-post-media-${post.id}`}
            className="block w-full bg-black"
            aria-label={`عرض صورة منشور ${post.authorName}`}
          >
            <img src={profileImageUrl(post.mediaUrl)} alt="" className="max-h-[70vh] w-full object-contain" />
          </button>
        ) : null}
      </article>

      <section id="comments-list" aria-label="التعليقات" className="space-y-4 px-4 py-4">
        {post.comments.map((comment) => {
          const mayManage = isPostOwner || currentUserId === comment.userId;
          return (
            <article key={comment.id} data-testid={`comment-${comment.id}`} className="flex items-start gap-2.5">
              <Link to="/profiles/$profileId" params={{ profileId: comment.userId }} aria-label={`الانتقال إلى ملف ${comment.authorName}`}>
                <img src={profileImageUrl(comment.authorAvatarUrl) || "/favicon.ico"} alt={comment.authorName} className="size-9 rounded-full object-cover" />
              </Link>
              <div className="min-w-0 flex-1 rounded-2xl bg-surface px-3.5 py-2.5">
                <Link to="/profiles/$profileId" params={{ profileId: comment.userId }} className="text-xs font-bold">{comment.authorName}</Link>
                {editingCommentId === comment.id
                  ? <div className="mt-2 space-y-2">
                    <Textarea value={editingBody} onChange={(event) => setEditingBody(event.target.value)} maxLength={1000} aria-label="تعديل نص التعليق" className="min-h-16 bg-background text-sm" />
                    <div className="flex gap-2">
                      <button type="button" disabled={pending || (!editingBody.trim() && !comment.mediaUrl)} onClick={() => void editComment(comment.id)} className="rounded-lg bg-foreground px-3 py-1.5 text-xs font-bold text-background disabled:opacity-50">حفظ</button>
                      <button type="button" onClick={() => setEditingCommentId("")} className="rounded-lg px-3 py-1.5 text-xs font-semibold">إلغاء</button>
                    </div>
                  </div>
                  : comment.body ? <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed">{comment.body}</p> : null}
                {comment.mediaUrl ? comment.mediaType === "audio"
                  ? <audio src={profileImageUrl(comment.mediaUrl)} controls className="mt-2 w-full" />
                  : <img src={profileImageUrl(comment.mediaUrl)} alt="" className="mt-2 max-h-72 rounded-xl object-contain" />
                  : null}
                <time className="mt-1 block text-[10px] text-muted-foreground">{formatDate(new Date(comment.createdAt))}</time>
              </div>
              {mayManage ? (
                <div className="flex gap-1">
                  <button type="button" aria-label="تعديل التعليق" data-testid={`button-edit-comment-${comment.id}`} onClick={() => { setEditingCommentId(comment.id); setEditingBody(comment.body); }} className="flex size-8 items-center justify-center rounded-full text-muted-foreground hover:bg-surface">
                    <Pencil className="size-3.5" />
                  </button>
                  <button type="button" aria-label="حذف التعليق" data-testid={`button-delete-comment-${comment.id}`} onClick={() => void deleteComment(comment.id)} className="flex size-8 items-center justify-center rounded-full text-muted-foreground hover:bg-rose-50 hover:text-rose-700">
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              ) : null}
            </article>
          );
        })}
        {!post.comments.length ? <p className="py-8 text-center text-sm text-muted-foreground">كن أول من يعلّق على هذا المنشور.</p> : null}
      </section>
      {lightboxOpen && post.mediaUrl && post.mediaType !== "video" ? (
        <PostMediaLightbox
          images={[{ src: profileImageUrl(post.mediaUrl), alt: `صورة منشور ${post.authorName}` }]}
          authorName={post.authorName}
          authorAvatarUrl={profileImageUrl(post.authorAvatarUrl)}
          authorDetails={post.authorRole}
          dateLabel={formatDate(new Date(post.createdAt))}
          likeCount={post.likeCount}
          commentCount={post.comments.length}
          shareCount={post.shareCount}
          likedByMe={post.likedByMe}
          onLike={likePostFromLightbox}
          onComment={() => {
            window.setTimeout(
              () => document.getElementById("comments-list")?.scrollIntoView({ behavior: "smooth" }),
              0,
            );
          }}
          onShare={sharePostFromLightbox}
          onClose={() => setLightboxOpen(false)}
        />
      ) : null}

      <div className="border-t border-border px-4 py-4">
        <Form {...form}>
          <form onSubmit={form.handleSubmit(sendComment)} className="space-y-3">
            <FormField
              control={form.control}
              name="body"
              render={({ field }) => (
                <FormItem>
                  <FormControl>
                    <Textarea {...field} disabled={pending} maxLength={1000} rows={2} aria-label="اكتب تعليقاً" placeholder="اكتب تعليقاً…" data-testid={`input-comment-body-${post.id}`} className="min-h-20 resize-none border-black bg-background" />
                  </FormControl>
                </FormItem>
              )}
            />
            <div className="flex items-center justify-between gap-3">
              <button type="submit" disabled={pending || !form.watch("body").trim() || !currentUserId} aria-label="إرسال التعليق" data-testid={`button-send-comment-${post.id}`} className="flex size-10 items-center justify-center rounded-full bg-foreground text-background disabled:opacity-50">
                <Send className="size-4" />
              </button>
            </div>
          </form>
        </Form>
        {error ? <p role="alert" className="mt-3 text-sm text-destructive">{error}</p> : null}
      </div>
      <QworxBottomNav active="home" />
    </main>
  );
}
