import { useState } from "react";

type DeleteMode = "image" | "text" | "all";

export function PostDeleteOptions({
  hasImage,
  hasText,
  onDelete,
  label,
}: {
  hasImage: boolean;
  hasText: boolean;
  label: string;
  onDelete: (mode: DeleteMode) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <button type="button" aria-label={label} aria-expanded={open} onClick={() => setOpen((value) => !value)}
        className="flex size-9 items-center justify-center rounded-full bg-rose-50 text-rose-700">
        <span aria-hidden>🗑️</span>
      </button>
      {open ? (
        <div role="dialog" aria-label={label} className="absolute end-0 top-11 z-40 w-56 rounded-2xl border border-border bg-card p-2 shadow-xl">
          <p className="px-3 py-2 text-xs font-bold">خيارات حذف المنشور</p>
          {hasImage ? <button type="button" onClick={() => { onDelete("image"); setOpen(false); }} className="w-full rounded-xl px-3 py-2.5 text-start text-xs hover:bg-surface">حذف الصورة فقط</button> : null}
          {hasText ? <button type="button" onClick={() => { onDelete("text"); setOpen(false); }} className="w-full rounded-xl px-3 py-2.5 text-start text-xs hover:bg-surface">حذف النص فقط</button> : null}
          <button type="button" onClick={() => { onDelete("all"); setOpen(false); }} className="w-full rounded-xl px-3 py-2.5 text-start text-xs font-bold text-destructive hover:bg-surface">حذف المنشور بالكامل</button>
          <button type="button" onClick={() => setOpen(false)} className="mt-1 w-full rounded-xl bg-surface px-3 py-2.5 text-xs font-semibold">إلغاء</button>
        </div>
      ) : null}
    </div>
  );
}
