import { useCallback, useEffect, useRef, useState, type TouchEvent } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Heart,
  MessageCircle,
  MoreHorizontal,
  Share2,
  X,
} from "lucide-react";

type LightboxImage = { src: string; alt: string };

type PostMediaLightboxProps = {
  images: LightboxImage[];
  initialIndex?: number;
  authorName: string;
  authorAvatarUrl?: string;
  authorDetails?: string;
  dateLabel: string;
  likeCount: number;
  commentCount: number;
  shareCount: number;
  likedByMe?: boolean;
  onLike: () => void;
  onComment: () => void;
  onShare: () => void | Promise<void>;
  onClose: () => void;
};

function distanceBetweenTouches(touches: TouchEvent<HTMLDivElement>["touches"]) {
  const first = touches.item(0);
  const second = touches.item(1);
  if (!first || !second) return 0;
  return Math.hypot(first.clientX - second.clientX, first.clientY - second.clientY);
}

export function PostMediaLightbox({
  images,
  initialIndex = 0,
  authorName,
  authorAvatarUrl,
  authorDetails,
  dateLabel,
  likeCount,
  commentCount,
  shareCount,
  likedByMe = false,
  onLike,
  onComment,
  onShare,
  onClose,
}: PostMediaLightboxProps) {
  const [index, setIndex] = useState(Math.min(initialIndex, Math.max(images.length - 1, 0)));
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [menuOpen, setMenuOpen] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const scaleRef = useRef(1);
  const offsetRef = useRef({ x: 0, y: 0 });
  const onCloseRef = useRef(onClose);
  const moveImageRef = useRef<(step: number) => void>(() => undefined);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const lastTouchRef = useRef<{ x: number; y: number } | null>(null);
  const pinchRef = useRef<{ distance: number; scale: number } | null>(null);
  const currentImage = images[index];

  const setZoom = useCallback((value: number) => {
    const nextScale = Math.min(4, Math.max(1, value));
    scaleRef.current = nextScale;
    setScale(nextScale);
    if (nextScale === 1) {
      offsetRef.current = { x: 0, y: 0 };
      setOffset({ x: 0, y: 0 });
    }
  }, []);

  const moveImage = useCallback(
    (step: number) => {
      if (images.length < 2) return;
      setIndex((current) => (current + step + images.length) % images.length);
      setZoom(1);
    },
    [images.length, setZoom],
  );
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    moveImageRef.current = moveImage;
  }, [moveImage]);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCloseRef.current();
      if (event.key === "ArrowRight") moveImageRef.current(-1);
      if (event.key === "ArrowLeft") moveImageRef.current(1);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const onTouchStart = (event: TouchEvent<HTMLDivElement>) => {
    if (event.touches.length === 2) {
      pinchRef.current = {
        distance: distanceBetweenTouches(event.touches),
        scale: scaleRef.current,
      };
      touchStartRef.current = null;
      lastTouchRef.current = null;
      return;
    }
    if (event.touches.length === 1) {
      const touch = event.touches.item(0);
      if (touch) {
        const point = { x: touch.clientX, y: touch.clientY };
        touchStartRef.current = point;
        lastTouchRef.current = point;
      }
    }
  };

  const onTouchMove = (event: TouchEvent<HTMLDivElement>) => {
    if (event.touches.length === 2 && pinchRef.current) {
      const ratio = distanceBetweenTouches(event.touches) / pinchRef.current.distance;
      setZoom(pinchRef.current.scale * ratio);
      return;
    }
    if (event.touches.length === 1 && scaleRef.current > 1 && lastTouchRef.current) {
      const touch = event.touches.item(0);
      if (!touch) return;
      const point = { x: touch.clientX, y: touch.clientY };
      const previous = lastTouchRef.current;
      const bounds = stageRef.current?.getBoundingClientRect();
      const maxX = ((bounds?.width ?? window.innerWidth) * (scaleRef.current - 1)) / 2;
      const maxY = ((bounds?.height ?? window.innerHeight) * (scaleRef.current - 1)) / 2;
      const nextOffset = {
        x: Math.min(maxX, Math.max(-maxX, offsetRef.current.x + point.x - previous.x)),
        y: Math.min(maxY, Math.max(-maxY, offsetRef.current.y + point.y - previous.y)),
      };
      offsetRef.current = nextOffset;
      setOffset(nextOffset);
      lastTouchRef.current = point;
    }
  };

  const onTouchEnd = (event: TouchEvent<HTMLDivElement>) => {
    if (pinchRef.current) {
      if (event.touches.length < 2) pinchRef.current = null;
      touchStartRef.current = null;
      lastTouchRef.current = null;
      return;
    }
    const start = touchStartRef.current;
    const end = event.changedTouches[0];
    if (start && end && scaleRef.current <= 1.05) {
      const distance = end.clientX - start.x;
      if (distance < -55) moveImage(1);
      if (distance > 55) moveImage(-1);
    }
    touchStartRef.current = null;
    lastTouchRef.current = null;
  };

  const share = () => {
    setMenuOpen(false);
    void Promise.resolve(onShare()).catch(() => undefined);
  };

  if (!currentImage) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="عارض الصور"
      dir="rtl"
      data-testid="post-media-lightbox"
      className="fixed inset-0 z-[80] bg-black text-white"
      onClick={onClose}
    >
      <header
        className="absolute inset-x-0 top-0 z-20 flex h-16 items-center justify-between bg-gradient-to-b from-black/80 to-transparent px-4 pt-[env(safe-area-inset-top)]"
        onClick={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          aria-label="إغلاق عارض الصور"
          data-testid="button-close-media-lightbox"
          onClick={onClose}
          className="flex size-10 items-center justify-center rounded-full bg-white/10 hover:bg-white/20"
        >
          <X className="size-5" />
        </button>
        <span
          className="absolute left-1/2 -translate-x-1/2 text-sm font-semibold"
          aria-live="polite"
        >
          {index + 1} من {images.length}
        </span>
        <div className="relative">
          <button
            type="button"
            aria-label="خيارات الصورة"
            aria-expanded={menuOpen}
            data-testid="button-lightbox-menu"
            onClick={() => setMenuOpen((open) => !open)}
            className="flex size-10 items-center justify-center rounded-full bg-white/10 hover:bg-white/20"
          >
            <MoreHorizontal className="size-5" />
          </button>
          {menuOpen ? (
            <div
              role="menu"
              className="absolute left-0 top-12 z-30 w-44 overflow-hidden rounded-xl border border-white/10 bg-[#171717] py-1 shadow-xl"
              onClick={(event) => event.stopPropagation()}
            >
              <a
                href={currentImage.src}
                download={`qworx-post-photo-${index + 1}`}
                role="menuitem"
                className="flex items-center gap-2 px-3 py-2.5 text-sm hover:bg-white/10"
              >
                <Download className="size-4" />
                حفظ الصورة
              </a>
              <button
                type="button"
                role="menuitem"
                onClick={share}
                className="flex w-full items-center gap-2 px-3 py-2.5 text-start text-sm hover:bg-white/10"
              >
                <Share2 className="size-4" />
                مشاركة الصورة
              </button>
            </div>
          ) : null}
        </div>
      </header>

      <div
        ref={stageRef}
        className="absolute inset-x-0 bottom-32 top-16 flex items-center justify-center overflow-hidden px-2"
        style={{ touchAction: "none" }}
        onClick={(event) => event.stopPropagation()}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        onDoubleClick={() => setZoom(scaleRef.current > 1 ? 1 : 2)}
      >
        {images.length > 1 ? (
          <button
            type="button"
            aria-label="الصورة التالية"
            data-testid="button-lightbox-next"
            onClick={() => moveImage(1)}
            className="absolute end-2 z-10 hidden size-11 items-center justify-center rounded-full bg-black/50 sm:flex"
          >
            <ChevronRight className="size-6" />
          </button>
        ) : null}
        <img
          key={currentImage.src}
          src={currentImage.src}
          alt={currentImage.alt}
          draggable={false}
          className="max-h-full max-w-full select-none object-contain"
          style={{
            transform: `translate(${offset.x}px, ${offset.y}px) scale(${scale})`,
            transition: pinchRef.current ? "none" : "transform 120ms ease-out",
          }}
        />
        {images.length > 1 ? (
          <button
            type="button"
            aria-label="الصورة السابقة"
            data-testid="button-lightbox-previous"
            onClick={() => moveImage(-1)}
            className="absolute start-2 z-10 hidden size-11 items-center justify-center rounded-full bg-black/50 sm:flex"
          >
            <ChevronLeft className="size-6" />
          </button>
        ) : null}
      </div>

      <footer
        className="absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-black via-black/95 to-transparent px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-8"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="mx-auto flex max-w-2xl items-center gap-3">
          {authorAvatarUrl ? (
            <img
              src={authorAvatarUrl}
              alt=""
              className="size-11 shrink-0 rounded-full object-cover"
            />
          ) : (
            <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-white/15 text-sm font-bold">
              {authorName.slice(0, 1)}
            </span>
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold">{authorName}</p>
            <p className="truncate text-xs text-white/70">
              {authorDetails ? `${authorDetails} · ` : ""}
              {dateLabel}
            </p>
          </div>
        </div>
        <div className="mx-auto mt-3 flex max-w-2xl items-center justify-between border-t border-white/15 pt-2">
          <button
            type="button"
            aria-label="إعجاب"
            aria-pressed={likedByMe}
            data-testid="button-lightbox-like"
            onClick={onLike}
            className={`flex min-w-16 flex-col items-center gap-0.5 rounded-lg px-3 py-1.5 text-xs ${likedByMe ? "text-rose-400" : "text-white"}`}
          >
            <Heart className={`size-5 ${likedByMe ? "fill-current" : ""}`} />
            <span>{likeCount}</span>
          </button>
          <button
            type="button"
            aria-label="التعليقات"
            data-testid="button-lightbox-comments"
            onClick={() => {
              onClose();
              onComment();
            }}
            className="flex min-w-16 flex-col items-center gap-0.5 rounded-lg px-3 py-1.5 text-xs text-white"
          >
            <MessageCircle className="size-5" />
            <span>{commentCount}</span>
          </button>
          <button
            type="button"
            aria-label="مشاركة المنشور"
            data-testid="button-lightbox-share"
            onClick={share}
            className="flex min-w-16 flex-col items-center gap-0.5 rounded-lg px-3 py-1.5 text-xs text-white"
          >
            <Share2 className="size-5" />
            <span>{shareCount}</span>
          </button>
        </div>
      </footer>
    </div>
  );
}
