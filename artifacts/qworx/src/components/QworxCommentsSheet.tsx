import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { useRequestUploadUrl } from "@workspace/api-client-react";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import { profileImageUrl } from "@/components/ProfileEditor";
import type { SharedPost } from "@/components/QworxPostCard";
import { useQworxState } from "@/lib/qworx";
import { uploadQworxMedia } from "@/lib/qworx-upload";
import {
  Heart,
  ImagePlus,
  MessageCircle,
  Mic,
  Pencil,
  Send,
  Share2,
  Square,
  ThumbsUp,
  Trash2,
  X,
} from "lucide-react";

type Comment = SharedPost["comments"][number];
type Attachment = { file: File; type: "image" | "audio"; previewUrl: string };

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
  const requestUpload = useRequestUploadUrl();
  const post = state?.feedPosts?.find((item) => item.id === initialPost.id) ?? initialPost;
  const currentUserId = state?.profile?.id;
  const isPostOwner = !!currentUserId && currentUserId === post.workerId;
  const [body, setBody] = useState("");
  const [attachment, setAttachment] = useState<Attachment | null>(null);
  const [replyTo, setReplyTo] = useState<Comment | null>(null);
  const [editingCommentId, setEditingCommentId] = useState("");
  const [editingBody, setEditingBody] = useState("");
  const [error, setError] = useState("");
  const [recording, setRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const previewRef = useRef("");
  const ignoreStopRef = useRef(false);
  const busy = action.isPending || requestUpload.isPending;

  const clearAttachment = () => {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    previewRef.current = "";
    setAttachment(null);
  };

  useEffect(
    () => () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (recorderRef.current?.state === "recording") {
        ignoreStopRef.current = true;
        recorderRef.current.stop();
      }
      streamRef.current?.getTracks().forEach((track) => track.stop());
      if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    },
    [],
  );

  const chooseImage = (event: ChangeEvent<HTMLInputElement>) => {
    if (readOnly) return;
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/") || file.size > 5_000_000) {
      setError("اختر صورة لا يتجاوز حجمها 5 ميغابايت.");
      return;
    }
    clearAttachment();
    const previewUrl = URL.createObjectURL(file);
    previewRef.current = previewUrl;
    setAttachment({ file, type: "image", previewUrl });
    setError("");
  };

  const stopRecording = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
  };

  const startRecording = async () => {
    if (readOnly) return;
    setError("");
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError("تسجيل الصوت غير مدعوم في هذا المتصفح.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mimeType = ["audio/webm", "audio/ogg", "audio/mp4"].find((type) =>
        MediaRecorder.isTypeSupported(type),
      );
      if (!mimeType) {
        stream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        setError("لا يدعم هذا المتصفح تنسيقاً مناسباً للتسجيل الصوتي.");
        return;
      }
      const recorder = new MediaRecorder(stream, { mimeType });
      chunksRef.current = [];
      ignoreStopRef.current = false;
      recorder.ondataavailable = (event) => {
        if (event.data.size) chunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        recorderRef.current = null;
        if (timerRef.current) clearInterval(timerRef.current);
        timerRef.current = null;
        if (ignoreStopRef.current) return;
        const contentType =
          (recorder.mimeType || mimeType || "audio/webm").split(";")[0] || "audio/webm";
        const blob = new Blob(chunksRef.current, { type: contentType });
        if (!blob.size) {
          setError("لم يُسجّل صوت. حاول مرة أخرى.");
          setRecording(false);
          return;
        }
        if (blob.size > 15_000_000) {
          setError("حجم الملاحظة الصوتية كبير. سجّل مقطعاً أقصر.");
          setRecording(false);
          return;
        }
        const extension =
          contentType === "audio/mp4" ? "m4a" : contentType === "audio/ogg" ? "ogg" : "webm";
        const file = new File([blob], `voice-note.${extension}`, { type: contentType });
        clearAttachment();
        const previewUrl = URL.createObjectURL(file);
        previewRef.current = previewUrl;
        setAttachment({ file, type: "audio", previewUrl });
        setRecording(false);
      };
      recorderRef.current = recorder;
      recorder.start();
      setRecordingSeconds(0);
      setRecording(true);
      timerRef.current = setInterval(
        () =>
          setRecordingSeconds((seconds) => {
            if (seconds + 1 >= 60) stopRecording();
            return seconds + 1;
          }),
        1000,
      );
    } catch {
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      setError("تعذر الوصول إلى الميكروفون. تحقق من إذن التسجيل ثم أعد المحاولة.");
      setRecording(false);
    }
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (readOnly || !currentUserId || (!body.trim() && !attachment)) return;
    setError("");
    try {
      let mediaUrl: string | undefined;
      if (attachment) {
        mediaUrl = await uploadQworxMedia(attachment.file, () =>
          requestUpload.mutateAsync({
            data: {
              name: attachment.file.name,
              size: attachment.file.size,
              contentType: attachment.file.type,
            },
          }),
        );
      }
      await action.mutateAsync({
        data: {
          action: "addPostComment",
          data: {
            postId: post.id,
            body: body.trim(),
            ...(mediaUrl && attachment ? { mediaUrl, mediaType: attachment.type } : {}),
            ...(replyTo ? { parentCommentId: replyTo.id } : {}),
          },
        },
      });
      setBody("");
      setReplyTo(null);
      clearAttachment();
    } catch {
      setError("تعذر إرسال التعليق أو رفع المرفق. حاول مرة أخرى.");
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

  const togglePostLike = async () => {
    if (readOnly) return;
    setError("");
    try {
      await action.mutateAsync({ data: { action: "togglePostLike", data: { postId: post.id } } });
    } catch {
      setError("تعذر تسجيل الإعجاب بالمنشور. حاول مرة أخرى.");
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

  const sharePost = async () => {
    if (readOnly) return;
    setError("");
    try {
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
      } else if (navigator.clipboard) await navigator.clipboard.writeText(url);
      else throw new Error("Sharing unavailable");
      await action.mutateAsync({ data: { action: "recordPostShare", data: { postId: post.id } } });
    } catch {
      setError("تعذر مشاركة المنشور. حاول مرة أخرى.");
    }
  };

  const timeLabel = (createdAt: string) => {
    const date = new Date(createdAt);
    return Number.isNaN(date.getTime())
      ? ""
      : date.toLocaleString("ar", { dateStyle: "short", timeStyle: "short" });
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
          <div className="mb-2 flex items-center gap-1.5 px-1" aria-label="تفاعلات سريعة">
            {[
              { label: "إعجاب", Icon: ThumbsUp },
              { label: "أحببته", Icon: Heart },
            ].map(({ label, Icon }) => (
              <button
                key={label}
                type="button"
                onClick={() => void togglePostLike()}
                disabled={busy || readOnly || !currentUserId}
                aria-pressed={post.likedByMe}
                data-testid={`button-quick-reaction-${label}`}
                className={`flex size-8 items-center justify-center rounded-full transition-colors hover:bg-[#f1e9de] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#806148] disabled:opacity-50 ${post.likedByMe ? "text-[#ad5144]" : "text-[#756046]"}`}
                aria-label={`تسجيل ${label} للمنشور`}
              >
                <Icon className="size-4" />
              </button>
            ))}
            <button
              type="button"
              onClick={() => void sharePost()}
              disabled={busy || readOnly}
              data-testid={`button-sheet-share-post-${post.id}`}
              className="ms-auto inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-bold text-[#746858] hover:bg-[#f3eee7] disabled:opacity-50"
            >
              <Share2 className="size-3.5" /> مشاركة
            </button>
          </div>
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
          {attachment ? (
            <div className="mb-2 flex items-center gap-2 rounded-xl bg-[#f4eee6] p-2">
              {attachment.type === "audio" ? (
                <audio src={attachment.previewUrl} controls className="min-w-0 flex-1" />
              ) : (
                <img
                  src={attachment.previewUrl}
                  alt="معاينة المرفق"
                  className="max-h-16 max-w-24 rounded-lg object-cover"
                />
              )}
              <button
                type="button"
                aria-label="إزالة المرفق"
                onClick={clearAttachment}
                className="flex size-8 items-center justify-center rounded-full hover:bg-white"
              >
                <X className="size-4" />
              </button>
            </div>
          ) : null}
          <form
            onSubmit={(event) => void submit(event)}
            className="flex items-end gap-2 rounded-[22px] border-2 border-[#25231f] bg-white px-2 py-1.5 shadow-[0_2px_0_#25231f]"
          >
            <label
              className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#756046] hover:bg-[#f4eee6]"
              aria-label="إرفاق صورة"
            >
              <ImagePlus className="size-[18px]" />
              <input
                type="file"
                accept="image/*"
                disabled={busy || recording || readOnly}
                className="sr-only"
                data-testid={`input-sheet-comment-image-${post.id}`}
                onChange={chooseImage}
              />
            </label>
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
              type="button"
              disabled={busy || readOnly}
              onClick={() => (recording ? stopRecording() : void startRecording())}
              aria-label={recording ? "إيقاف التسجيل" : "تسجيل صوت"}
              data-testid={`button-sheet-comment-voice-${post.id}`}
              className={`flex size-9 shrink-0 items-center justify-center rounded-full disabled:opacity-50 ${recording ? "bg-[#f8e4df] text-[#ad5144]" : "text-[#756046] hover:bg-[#f4eee6]"}`}
            >
              {recording ? (
                <Square className="size-4 fill-current" />
              ) : (
                <Mic className="size-[18px]" />
              )}
            </button>
            <button
              type="submit"
              disabled={busy || readOnly || recording || (!body.trim() && !attachment) || !currentUserId}
              aria-label="إرسال التعليق"
              data-testid={`button-sheet-send-comment-${post.id}`}
              className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#27251f] text-white transition-transform active:scale-95 disabled:opacity-40"
            >
              <Send className="size-4 rtl:rotate-180" />
            </button>
          </form>
          {recording ? (
            <p role="status" className="px-2 pt-1 text-[10px] font-semibold text-[#ad5144]">
              جارٍ التسجيل · {recordingSeconds}ث
            </p>
          ) : null}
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
