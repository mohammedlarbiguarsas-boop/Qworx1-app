import { useEffect, useState, type FormEvent } from "react";
import { ImagePlus, Send, Video } from "lucide-react";

import { useRequestUploadUrl } from "@workspace/api-client-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useI18n } from "@/lib/i18n";
import { useQworxState } from "@/lib/qworx";

export type QworxComposerMode = "post" | "story" | "video";

const modeLabel: Record<QworxComposerMode, string> = {
  post: "نشر منشور",
  story: "نشر قصة",
  video: "نشر فيديو",
};

export function QworxContentComposer({
  mode,
  open,
  onOpenChange,
}: {
  mode: QworxComposerMode;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { t } = useI18n();
  const { action } = useQworxState();
  const requestUpload = useRequestUploadUrl();
  const [caption, setCaption] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [sponsored, setSponsored] = useState(false);
  const [preview, setPreview] = useState("");
  const [error, setError] = useState("");
  const pending = action.isPending || requestUpload.isPending;
  const needsVideo = mode === "video";
  const needsMedia = mode !== "post";

  useEffect(() => {
    if (!file) {
      setPreview("");
      return;
    }
    const objectUrl = URL.createObjectURL(file);
    setPreview(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  useEffect(() => {
    if (!open) {
      setCaption("");
      setFile(null);
      setError("");
    }
  }, [open]);

  const chooseFile = (next: File | undefined) => {
    if (!next) return;
    const isVideo = next.type.startsWith("video/");
    const allowedVideo = ["video/mp4", "video/webm", "video/quicktime"].includes(next.type);
    if (mode === "video" && (!allowedVideo || next.size > 30_000_000)) {
      setError("اختر فيديو MP4 أو WebM أو MOV بحجم لا يتجاوز 30 ميغابايت.");
      return;
    }
    if (mode === "story" && ((!isVideo && !next.type.startsWith("image/")) ||
      (isVideo ? !allowedVideo || next.size > 30_000_000 : next.size > 5_000_000))) {
      setError("اختر صورة حتى 5 ميغابايت أو فيديو قصيراً حتى 30 ميغابايت.");
      return;
    }
    if (mode === "post" && (!next.type.startsWith("image/") || next.size > 5_000_000)) {
      setError("اختر صورة لا يتجاوز حجمها 5 ميغابايت.");
      return;
    }
    setFile(next);
    setError("");
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    const text = caption.trim();
    if (!text && mode !== "story") {
      setError("أضف وصفاً قصيراً قبل النشر.");
      return;
    }
    if (needsMedia && !file) {
      setError("أرفق صورة أو فيديو أولاً.");
      return;
    }
    try {
      let mediaUrl: string | undefined;
      if (file) {
        const upload = await requestUpload.mutateAsync({
          data: { name: file.name, size: file.size, contentType: file.type },
        });
        const response = await fetch(upload.uploadURL, {
          method: "PUT",
          headers: { "Content-Type": file.type },
          body: file,
        });
        if (!response.ok) throw new Error("Upload failed");
        mediaUrl = upload.objectPath;
      }
      if (mode === "story") {
        await action.mutateAsync({
          data: {
            action: "publishStory",
            data: { caption: text, mediaUrl, mediaType: file?.type.startsWith("video/") ? "video" : "photo" },
          },
        });
      } else {
        await action.mutateAsync({
          data: {
            action: "publishPost",
            data: {
              caption: text,
              ...(mediaUrl ? { mediaUrl } : {}),
              mediaType: mode === "video" ? "video" : "photo",
              isSponsored: mode === "video" && sponsored,
            },
          },
        });
      }
      onOpenChange(false);
    } catch {
      setError("تعذر النشر الآن. تحقق من الاتصال ثم حاول مجدداً.");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85dvh] max-w-md overflow-y-auto rounded-3xl">
        <DialogHeader className="text-right">
          <DialogTitle>{modeLabel[mode]}</DialogTitle>
          <DialogDescription>سيظهر المحتوى باسم حسابك الحالي.</DialogDescription>
        </DialogHeader>
        <form onSubmit={(event) => void submit(event)} className="space-y-3">
          <textarea
            value={caption}
            onChange={(event) => setCaption(event.target.value)}
            maxLength={1000}
            rows={3}
            placeholder={mode === "story" ? "أضف تعليقاً للقصة (اختياري)" : "اكتب وصفاً قصيراً"}
            className="w-full resize-none rounded-2xl border border-border bg-background p-3 text-sm outline-none focus:border-foreground"
          />
          {mode === "video" ? (
            <label className="flex items-center gap-2 rounded-xl bg-surface px-3 py-2 text-xs font-semibold">
              <input type="checkbox" checked={sponsored} onChange={(event) => setSponsored(event.target.checked)} />
              عرض الفيديو كإعلان
            </label>
          ) : null}
          {mode !== "story" || !file ? (
            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-border px-4 py-3 text-sm font-semibold">
              {needsVideo ? <Video className="size-4" /> : <ImagePlus className="size-4" />}
              {file ? file.name : needsVideo ? "اختيار فيديو" : "إرفاق صورة"}
              <input
                type="file"
                accept={mode === "post" ? "image/*" : "image/*,video/mp4,video/webm,video/quicktime"}
                className="sr-only"
                onChange={(event) => {
                  chooseFile(event.currentTarget.files?.[0]);
                  event.currentTarget.value = "";
                }}
              />
            </label>
          ) : null}
          {preview ? file?.type.startsWith("video/")
            ? <video src={preview} controls playsInline className="max-h-56 w-full rounded-xl bg-black" />
            : <img src={preview} alt="" className="max-h-56 w-full rounded-xl object-contain" />
            : null}
          {error ? <p role="alert" className="text-sm font-semibold text-destructive">{error}</p> : null}
          <button
            type="submit"
            disabled={pending || (!caption.trim() && mode !== "story") || (needsMedia && !file)}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-foreground px-4 py-3 text-sm font-bold text-background disabled:opacity-50"
          >
            <Send className="size-4" />
            {pending ? t("artisan.home.publishing") : modeLabel[mode]}
          </button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
