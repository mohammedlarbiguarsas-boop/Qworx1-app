import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { ImagePlus, Minus, Plus, RotateCcw } from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type CropKind = "avatar" | "cover";

type SourceImage = {
  file: File;
  url: string;
  image: HTMLImageElement;
  width: number;
  height: number;
};

const stageSize = (kind: CropKind) => ({ width: 320, height: kind === "avatar" ? 320 : 120 });

export function OnboardingImageCropper({
  kind,
  title,
  currentFile,
  onChange,
}: {
  kind: CropKind;
  title: string;
  currentFile?: File | undefined;
  onChange: (file: File) => void;
}) {
  const [open, setOpen] = useState(false);
  const [source, setSource] = useState<SourceImage | null>(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const dragStart = useRef<{ x: number; y: number; offsetX: number; offsetY: number } | null>(null);
  const stage = stageSize(kind);
  const baseScale = source
    ? Math.max(stage.width / source.width, stage.height / source.height)
    : 1;
  const renderedWidth = source ? source.width * baseScale * zoom : stage.width;
  const renderedHeight = source ? source.height * baseScale * zoom : stage.height;
  useEffect(
    () => () => {
      if (source?.url) URL.revokeObjectURL(source.url);
    },
    [source?.url],
  );

  const chooseFile = async (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("اختر ملف صورة صالحاً.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const url = URL.createObjectURL(file);
      const image = new Image();
      image.src = url;
      await image.decode();
      setSource({ file, url, image, width: image.naturalWidth, height: image.naturalHeight });
      setZoom(1);
      setOffset({ x: 0, y: 0 });
      setOpen(true);
    } catch {
      setError("تعذر فتح الصورة. جرّب صورة أخرى.");
    } finally {
      setLoading(false);
    }
  };

  const clampOffset = (next: { x: number; y: number }, nextZoom = zoom) => {
    if (!source) return next;
    const width = source.width * baseScale * nextZoom;
    const height = source.height * baseScale * nextZoom;
    return {
      x: Math.max(-Math.max(0, (width - stage.width) / 2), Math.min(Math.max(0, (width - stage.width) / 2), next.x)),
      y: Math.max(-Math.max(0, (height - stage.height) / 2), Math.min(Math.max(0, (height - stage.height) / 2), next.y)),
    };
  };

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    dragStart.current = { x: event.clientX, y: event.clientY, offsetX: offset.x, offsetY: offset.y };
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!dragStart.current) return;
    setOffset(
      clampOffset({
        x: dragStart.current.offsetX + event.clientX - dragStart.current.x,
        y: dragStart.current.offsetY + event.clientY - dragStart.current.y,
      }),
    );
  };

  const handlePointerUp = () => {
    dragStart.current = null;
  };

  const saveCrop = () => {
    if (!source) return;
    setError("");
    try {
      const cropWidth = stage.width / (baseScale * zoom);
      const cropHeight = stage.height / (baseScale * zoom);
      const sx = Math.max(0, Math.min(source.width - cropWidth, (source.width - cropWidth) / 2 - offset.x / (baseScale * zoom)));
      const sy = Math.max(0, Math.min(source.height - cropHeight, (source.height - cropHeight) / 2 - offset.y / (baseScale * zoom)));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(cropWidth));
      canvas.height = Math.max(1, Math.round(cropHeight));
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Canvas is unavailable");
      context.drawImage(source.image, sx, sy, cropWidth, cropHeight, 0, 0, canvas.width, canvas.height);
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            setError("تعذر تجهيز الصورة. اختر قصاً أصغر أو صورة أخرى.");
            return;
          }
          const baseName = source.file.name.replace(/\.[^.]+$/, "") || "qworx-profile";
          onChange(new File([blob], `${baseName}-cropped.png`, { type: "image/png", lastModified: Date.now() }));
          setOpen(false);
          setSource(null);
        },
        "image/png",
      );
    } catch {
      setError("تعذر تجهيز الصورة على هذا الجهاز. جرّب صورة أخرى.");
    }
  };

  const previewUrl = useMemo(
    () => (currentFile ? URL.createObjectURL(currentFile) : ""),
    [currentFile],
  );
  useEffect(() => () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  return (
    <section className="rounded-2xl border border-border bg-card p-4" data-testid={`section-${kind}-cropper`}>
      <div className="flex items-center gap-3">
        {previewUrl ? (
          <img
            src={previewUrl}
            alt={title}
            className={kind === "avatar" ? "size-16 rounded-full object-cover" : "h-16 w-28 rounded-xl object-cover"}
            data-testid={`img-${kind}-preview`}
          />
        ) : (
          <span className={kind === "avatar" ? "flex size-16 items-center justify-center rounded-full bg-secondary text-muted-foreground" : "flex h-16 w-28 items-center justify-center rounded-xl bg-secondary text-muted-foreground"}>
            <ImagePlus className="size-5" />
          </span>
        )}
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-foreground">{title}</p>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            قصّ الصورة وحرّكها وكبّرها داخل الإطار. نحافظ على دقة القص دون ضغط الصورة.
          </p>
        </div>
        <label className="inline-flex min-h-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-border px-3 text-xs font-bold text-foreground">
          {loading ? "جارٍ الفتح…" : currentFile ? "تعديل" : "اختيار"}
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            data-testid={`input-${kind}-image`}
            disabled={loading}
            onChange={(event) => {
              void chooseFile(event.target.files?.[0]);
              event.currentTarget.value = "";
            }}
          />
        </label>
      </div>
      {error ? <p role="alert" className="mt-3 text-xs text-destructive">{error}</p> : null}

      <Dialog open={open} onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        if (!nextOpen) setSource(null);
      }}>
        <DialogContent dir="rtl" className="max-w-sm rounded-3xl">
          <DialogHeader>
            <DialogTitle>تأطير {title}</DialogTitle>
            <DialogDescription>اسحب الصورة داخل الإطار، أو عدّل التكبير حتى يظهر الجزء المناسب.</DialogDescription>
          </DialogHeader>
          {source ? (
            <>
              <div
                className="mx-auto touch-none overflow-hidden rounded-2xl bg-black"
                style={{ width: stage.width, height: stage.height, maxWidth: "100%" }}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                data-testid={`crop-stage-${kind}`}
              >
                <div className="relative h-full w-full overflow-hidden">
                  <img
                    src={source.url}
                    alt=""
                    draggable={false}
                    className="pointer-events-none absolute left-1/2 top-1/2 max-w-none select-none"
                    style={{
                      width: renderedWidth,
                      height: renderedHeight,
                      transform: `translate(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y}px))`,
                    }}
                  />
                  {kind === "avatar" ? (
                    <div className="pointer-events-none absolute inset-0 rounded-full ring-[999px] ring-black/45" />
                  ) : (
                    <div className="pointer-events-none absolute inset-0 border border-white/70" />
                  )}
                </div>
              </div>
              <div className="flex items-center gap-3">
                <Minus className="size-4 text-muted-foreground" />
                <input
                  aria-label="تكبير الصورة"
                  data-testid={`input-${kind}-zoom`}
                  type="range"
                  min="1"
                  max="3"
                  step="0.01"
                  value={zoom}
                  onChange={(event) => {
                    const nextZoom = Number(event.target.value);
                    setZoom(nextZoom);
                    setOffset((current) => clampOffset(current, nextZoom));
                  }}
                  className="w-full accent-foreground"
                />
                <Plus className="size-4 text-muted-foreground" />
                <button
                  type="button"
                  onClick={() => {
                    setZoom(1);
                    setOffset({ x: 0, y: 0 });
                  }}
                  aria-label="إعادة ضبط القص"
                  data-testid={`button-reset-${kind}-crop`}
                  className="flex size-9 shrink-0 items-center justify-center rounded-full bg-secondary"
                >
                  <RotateCcw className="size-4" />
                </button>
              </div>
            </>
          ) : null}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                setSource(null);
              }}
              data-testid={`button-cancel-${kind}-crop`}
              className="min-h-11 flex-1 rounded-xl border border-border text-sm font-bold"
            >
              إلغاء
            </button>
            <button
              type="button"
              onClick={saveCrop}
              disabled={!source}
              data-testid={`button-save-${kind}-crop`}
              className="min-h-11 flex-1 rounded-xl bg-foreground text-sm font-bold text-background disabled:opacity-50"
            >
              اعتماد الصورة
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}
