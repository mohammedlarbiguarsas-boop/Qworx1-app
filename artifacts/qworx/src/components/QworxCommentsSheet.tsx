import { useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import { profileImageUrl } from "@/components/ProfileEditor";
import type { SharedPost } from "@/components/QworxPostCard";
import { useQworxState } from "@/lib/qworx";
import {
  Heart,
  MessageCircle,
  Pencil,
  Send,
  Share2,
  Trash2,
  X,
} from "lucide-react";

type Comment = SharedPost["comments"][number];

function Avatar({
  src,
  name,
  size = "size-9",
}: {
  src?: string | null;
  name: string;
  size?: string;
}) {
  return src ? (
    <img
      src={profileImageUrl(src)}
      alt=""
      className={`${size} shrink-0 rounded-full object-cover`}
    />
  ) : (
    <span
      aria-hidden
      className={`${size} flex shrink-0 items-center justify-center rounded-full bg-[#f0e6d7] text-sm font-extrabold text-[#654c35]`}
    >
      {name.slice(0, 1)}
    </span>
  );
}

export function QworxCommentsSheet({
  post: initialPost,
  open,
  onOpenChange,
  readOnly = false,
}: {
  post: SharedPost;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  readOnly?: boolean;
}) {
  const { state, action } = useQworxState(undefined, { postId: initialPost.id });
  const post = state?.feedPosts?.find((item) => item.id === initialPost.id) ?? initialPost;
  const currentUserId = state?.profile?.id;
  const isPostOwner = !!currentUserId && currentUserId === post.workerId;
  const [body, setBody] = useState("");
  const [replyTo, setReplyTo] = useState<Comment | null>(null);
  const [editingCommentId, setEditingCommentId] = useState("");
  const [editingBody, setEditingBody] = useState("");
  const [error, setError] = useState("");
  const busy = action.isPending;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (readOnly || !currentUserId || !body.trim()) return;
    setError("");
    try {
      await action.mutateAsync({
        data: {
          action: "addPostComment",
          data: {
            postId: post.id,
            body: body.trim(),
            ...(replyTo ? { parentCommentId: replyTo.id } : {}),
          },
        },
      });
      setBody("");
      setReplyTo(null);
    } catch {
      setError("تعذر إرسال التعليق. حاول مرة أخرى.");
    }
  };

  const toggleCommentLike = async (comment: Comment) => {
    if (readOnly) return;
    setError("");
    try {
      await action.mutateAsync({
        data: { action: "togglePostCommentLike", data: { commentId: comment.id } },
      });
    } catch {
      setError("تعذر تسجيل الإعجاب بالتعليق. حاول مرة أخرى.");
    }
  };

  const editComment = async (comment: Comment) => {
    setError("");
    try {
      await action.mutateAsync({
        data: {
          action: "editPostComment",
          data: { commentId: comment.id, body: editingBody.trim() },
        },
      });
      setEditingCommentId("");
    } catch {
      setError("تعذر تعديل التعليق. حاول مرة أخرى.");
    }
  };

  const deleteComment = async (comment: Comment) => {
    if (!window.confirm("هل تريد حذف هذا التعليق؟")) return;
    setError("");
    try {
      await action.mutateAsync({
        data: { action: "deletePostComment", data: { commentId: comment.id } },
      });
      if (replyTo?.id === comment.id) setReplyTo(null);
      if (editingCommentId === comment.id) setEditingCommentId("");
    } catch {
      setError("تعذر حذف التعليق. حاول مرة أخرى.");
    }
  };

  const timeLabel = (createdAt: string) => {
    const date = new Date(createdAt);
    return Number.isNaN(date.getTime())
      ? ""
      : date.toLocaleString("ar-u-nu-latn", { dateStyle: "short", timeStyle: "short" });
  };
  const orderedComments = post.comments
    .filter((comment) => !comment.parentCommentId)
    .flatMap((comment) => [
      comment,
      ...post.comments
        .filter((reply) => reply.parentCommentId === comment.id)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    ]);

  return (
    <Drawer open={open} onOpenChange={onOpenChange} shouldScaleBackground={false}>
      <DrawerContent
        dir="rtl"
        data-testid={`sheet-post-comments-${post.id}`}
        overlayClassName="bg-black/50"
        className="mx-auto h-[88dvh] max-h-[880px] w-full max-w-2xl rounded-t-[28px] border-[#e7ddd0] bg-[#fffdf9] outline-none"
      >
        <header className="flex shrink-0 items-center justify-between border-b border-[#eee6dc] px-5 pb-3 pt-3">
          <div>
            <DrawerTitle className="text-base font-extrabold text-[#292720]">التعليقات</DrawerTitle>
            <DrawerDescription className="mt-1 text-xs text-[#827a70]">
              شارك رأيك مع أهل الصنعة
            </DrawerDescription>
          </div>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            aria-label="إغلاق التعليقات"
            data-testid={`button-close-comments-${post.id}`}
            className="flex size-9 items-center justify-center rounded-full text-[#6e665c] hover:bg-[#f3eee7] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#806148]"
          >
            <X className="size-4" />
          </button>
        </header>
        <div
          className="flex shrink-0 items-center justify-around border-b border-[#eee6dc] px-3 py-3 text-xs text-[#635d54]"
          data-testid={`summary-post-engagement-${post.id}`}
        >
          <span className="inline-flex items-center gap-1.5">
            <Heart className="size-4 text-[#ae5548]" /> {post.likeCount} إعجاب
          </span>
          <span className="inline-flex items-center gap-1.5">
            <MessageCircle className="size-4 text-[#756046]" /> {post.comments.length} تعليق
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Share2 className="size-4 text-[#756046]" /> {post.shareCount} مشاركة
          </span>
        </div>
        <section
          aria-label="قائمة التعليقات"
          className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-4"
          data-testid={`list-post-comments-${post.id}`}
        >
          {orderedComments.length ? (
            orderedComments.map((comment) => (
              <article
                key={comment.id}
                data-testid={`sheet-comment-${comment.id}`}
                className={`flex items-start gap-2.5 ${comment.parentCommentId ? "me-8" : ""}`}
              >
                {readOnly ? (
                  <span aria-hidden>
                    <Avatar src={comment.authorAvatarUrl} name={comment.authorName} />
                  </span>
                ) : (
                  <Link
                    to="/profiles/$profileId"
                    params={{ profileId: comment.userId }}
                    aria-label={`الملف الشخصي: ${comment.authorName}`}
                    className="rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#806148]"
                  >
                    <Avatar src={comment.authorAvatarUrl} name={comment.authorName} />
                  </Link>
                )}
                <div className="min-w-0 flex-1">
                  <div className="rounded-2xl rounded-tr-md bg-[#f5f0e9] px-3.5 py-2.5">
                    <div className="flex items-baseline justify-between gap-2">
                      {readOnly ? (
                        <span className="truncate text-xs font-extrabold text-[#39352e]">
                          {comment.authorName}
                        </span>
                      ) : (
                        <Link
                          to="/profiles/$profileId"
                          params={{ profileId: comment.userId }}
                          className="truncate text-xs font-extrabold text-[#39352e]"
                          data-testid={`link-comment-author-${comment.id}`}
                        >
                          {comment.authorName}
                        </Link>
                      )}
                      <time
                        className="shrink-0 text-[10px] text-[#8c8479]"
                        dateTime={comment.createdAt}
                      >
                        {timeLabel(comment.createdAt)}
                      </time>
                    </div>
                    {comment.parentCommentId ? (
                      <p className="mt-1 text-[10px] text-[#8c735b]">رد على تعليق</p>
                    ) : null}
                    {editingCommentId === comment.id ? (
                      <div className="mt-2 space-y-2">
                        <textarea
                          value={editingBody}
                          onChange={(event) => setEditingBody(event.target.value)}
                          maxLength={1000}
                          aria-label="تعديل نص التعليق"
                          data-testid={`input-edit-comment-${comment.id}`}
                          className="min-h-16 w-full resize-y rounded-xl border border-[#d9cebf] bg-white p-2 text-sm outline-none focus:border-[#806148]"
                        />
                        <div className="flex gap-2">
                          <button
                            type="button"
                            disabled={busy || (!editingBody.trim() && !comment.mediaUrl)}
                            onClick={() => void editComment(comment)}
                            data-testid={`button-save-comment-${comment.id}`}
                            className="rounded-lg bg-[#28251f] px-3 py-1.5 text-xs font-bold text-white disabled:opacity-50"
                          >
                            حفظ
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingCommentId("")}
                            data-testid={`button-cancel-edit-comment-${comment.id}`}
                            className="rounded-lg px-3 py-1.5 text-xs font-semibold text-[#756046] hover:bg-white"
                          >
                            إلغاء
                          </button>
                        </div>
                      </div>
                    ) : comment.body ? (
                      <p
                        className="mt-1 whitespace-pre-wrap break-words text-[13px] leading-6 text-[#403c35]"
                        data-testid={`text-comment-body-${comment.id}`}
                      >
                        {comment.body}
                      </p>
                    ) : null}
                    {comment.mediaUrl ? (
                      comment.mediaType === "audio" ? (
                        <audio
                          src={profileImageUrl(comment.mediaUrl)}
                          controls
                          className="mt-2 w-full"
                          data-testid={`audio-comment-${comment.id}`}
                        />
                      ) : (
                        <img
                          src={profileImageUrl(comment.mediaUrl)}
                          alt="مرفق التعليق"
                          className="mt-2 max-h-64 max-w-full rounded-xl object-contain"
                          data-testid={`img-comment-${comment.id}`}
                        />
                      )
                    ) : null}
                  </div>
                  <div className="mt-1 flex items-center gap-4 px-1">
                    <button
                      type="button"
                      disabled={readOnly}
                      onClick={() => {
                        const root = comment.parentCommentId
                          ? post.comments.find((item) => item.id === comment.parentCommentId)
                          : comment;
                        setReplyTo(root ?? comment);
                      }}
                      data-testid={`button-reply-comment-${comment.id}`}
                      className="text-[11px] font-bold text-[#746858] hover:text-[#332e27] disabled:opacity-40"
                    >
                      رد
                    </button>
                    <button
                      type="button"
                      aria-pressed={comment.likedByMe}
                      onClick={() => void toggleCommentLike(comment)}
                      disabled={busy || readOnly || !currentUserId}
                      data-testid={`button-like-comment-${comment.id}`}
                      className={`inline-flex items-center gap-1 text-[11px] font-semibold disabled:opacity-50 ${comment.likedByMe ? "text-[#ad5144]" : "text-[#746858]"}`}
                    >
                      <Heart className={`size-3.5 ${comment.likedByMe ? "fill-current" : ""}`} />{" "}
                      {comment.likeCount || "إعجاب"}
                    </button>
                    {!readOnly && currentUserId && (isPostOwner || currentUserId === comment.userId) ? (
                      <>
                        <button
                          type="button"
                          aria-label="تعديل التعليق"
                          data-testid={`button-edit-comment-${comment.id}`}
                          onClick={() => {
                            setEditingCommentId(comment.id);
                            setEditingBody(comment.body);
                          }}
                          className="flex size-6 items-center justify-center rounded-full text-[#746858] hover:bg-[#f3eee7]"
                        >
                          <Pencil className="size-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label="حذف التعليق"
                          data-testid={`button-delete-comment-${comment.id}`}
                          onClick={() => void deleteComment(comment)}
                          className="flex size-6 items-center justify-center rounded-full text-[#746858] hover:bg-[#f8e4df] hover:text-[#ad5144]"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </>
                    ) : null}
                  </div>
                </div>
              </article>
            ))
          ) : (
            <div
              className="flex min-h-36 flex-col items-center justify-center text-center"
              data-testid={`empty-post-comments-${post.id}`}
            >
              <span className="flex size-12 items-center justify-center rounded-full bg-[#f1e9de] text-[#806148]">
                <MessageCircle className="size-5" />
              </span>
              <p className="mt-3 text-sm font-bold text-[#51483d]">ابدأ الحديث</p>
              <p className="mt-1 text-xs text-[#898176]">كن أول من يشارك رأيه في هذا العمل.</p>
            </div>
          )}
        </section>
        <div className="shrink-0 border-t border-[#e9dfd3] bg-[#fffdf9] px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2.5">
          {readOnly ? (
            <p className="mb-2 rounded-lg bg-[#f4eee6] px-3 py-2 text-[11px] text-[#756046]">
              تعليقات مقاطع العرض للقراءة فقط.
            </p>
          ) : null}
          {replyTo ? (
            <div className="mb-2 flex items-center justify-between rounded-lg bg-[#f4eee6] px-3 py-2 text-[11px]">
              <span>
                رد على <strong>{replyTo.authorName}</strong>
              </span>
              <button
                type="button"
                aria-label="إلغاء الرد"
                onClick={() => setReplyTo(null)}
                className="flex size-6 items-center justify-center rounded-full hover:bg-white"
              >
                <X className="size-3.5" />
              </button>
            </div>
          ) : null}
          <form
            onSubmit={(event) => void submit(event)}
            className="flex items-end gap-2 rounded-[22px] border-2 border-[#25231f] bg-white px-2 py-1.5 shadow-[0_2px_0_#25231f]"
          >
            <textarea
              value={body}
              onChange={(event) => setBody(event.target.value)}
              disabled={busy || readOnly}
              maxLength={1000}
              rows={1}
              aria-label="اكتب تعليقاً"
              placeholder="اكتب تعليقاً…"
              data-testid={`input-sheet-comment-body-${post.id}`}
              className="max-h-24 min-h-9 min-w-0 flex-1 resize-none bg-transparent py-2 text-[13px] leading-5 outline-none placeholder:text-[#9b9388] disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={busy || readOnly || !body.trim() || !currentUserId}
              aria-label="إرسال التعليق"
              data-testid={`button-sheet-send-comment-${post.id}`}
              className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#27251f] text-white transition-transform active:scale-95 disabled:opacity-40"
            >
              <Send className="size-4 rtl:rotate-180" />
            </button>
          </form>
          {busy ? (
            <p role="status" className="px-2 pt-1 text-[10px] text-[#756046]">
              جارٍ الإرسال…
            </p>
          ) : null}
          {error ? (
            <p
              role="alert"
              className="px-2 pt-1 text-xs font-semibold text-destructive"
              data-testid={`status-sheet-comment-error-${post.id}`}
            >
              {error}
            </p>
          ) : null}
        </div>
      </DrawerContent>
    </Drawer>
  );
}
