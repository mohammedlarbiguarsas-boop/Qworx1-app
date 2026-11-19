import "./_group.css";

import { ArrowLeft, Bookmark, Camera, ImagePlus, Pencil, Settings, Star, Wrench } from "lucide-react";

export function Current() {
  return (
    <main dir="rtl" className="min-h-screen bg-background pb-10 text-foreground">
      <div className="mx-auto max-w-md">
        <header className="flex items-center justify-between px-6 pb-4 pt-8">
          <div className="flex items-center gap-3">
            <button className="flex size-9 items-center justify-center rounded-full border border-border" aria-label="العودة">
              <ArrowLeft className="size-4 rotate-180" />
            </button>
            <h1 className="text-2xl font-extrabold">الحساب</h1>
          </div>
          <button className="flex size-10 items-center justify-center rounded-full border border-border" aria-label="الإعدادات">
            <Settings className="size-[18px]" />
          </button>
        </header>

        <div className="space-y-4 px-5">
          <section className="overflow-hidden rounded-3xl bg-card" style={{ boxShadow: "var(--shadow-soft)" }}>
            <div className="h-32 overflow-hidden bg-surface">
              <img src="/__mockup/images/qworx-profile-cover.jpg" alt="" className="size-full object-cover" />
            </div>
            <div className="px-4 pb-5 text-center">
              <img
                src="/__mockup/images/qworx-profile-avatar.jpg"
                alt=""
                className="-mt-12 mx-auto size-24 rounded-full border-4 border-card object-cover"
              />
              <h2 className="mt-2 text-[22px] font-extrabold">ورشة نور للأثاث</h2>
              <p className="mx-auto mt-1 max-w-sm text-[12px] text-muted-foreground">تصميم وتنفيذ أثاث منزلي حسب الطلب</p>
              <p className="mt-1 text-[12px] text-muted-foreground">الجزائر العاصمة · 0550 12 34 56</p>
              <p className="mt-2 inline-flex items-center gap-2 text-[13px] font-semibold">
                <span>4.8</span>
                <span className="inline-flex items-center gap-0.5 text-rating">
                  {[1, 2, 3, 4, 5].map((star) => <Star key={star} className="size-3.5 fill-current" />)}
                </span>
              </p>
            </div>
          </section>

          <button className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-foreground px-4 py-3.5 text-[13px] font-extrabold text-background">
            <Pencil className="size-4" /> [ ✏️ تعديل البروفايل ]
          </button>
          <button className="flex w-full items-center justify-center gap-2 rounded-2xl bg-primary px-4 py-3.5 text-[14px] font-bold text-primary-foreground shadow-sm">
            <Wrench className="size-4" /> إدارة الورشة
          </button>
          <button className="flex w-full items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3 text-[13px] font-bold">
            <Bookmark className="size-4 text-muted-foreground" /> الموردون المحفوظون
          </button>

          <div className="grid grid-cols-2 rounded-2xl bg-surface p-1">
            <button className="rounded-xl bg-card px-3 py-3 text-[13px] font-bold shadow-sm">المنشورات</button>
            <button className="rounded-xl px-3 py-3 text-[13px] font-bold text-muted-foreground">معرض الأعمال</button>
          </div>

          <section className="space-y-3">
            <div className="space-y-2 rounded-2xl border border-border bg-card p-3">
              <textarea
                readOnly
                value=""
                placeholder="اكتب منشوراً للورشة"
                className="min-h-20 w-full rounded-xl bg-surface p-3 text-sm"
              />
              <div className="flex items-center gap-2">
                <span className="flex flex-1 items-center gap-2 text-xs text-muted-foreground"><ImagePlus className="size-4" /> إرفاق صورة</span>
                <button className="rounded-xl bg-foreground px-4 py-2 text-xs font-bold text-background">نشر</button>
              </div>
            </div>
            <article className="overflow-hidden border-y border-border bg-card">
              <div className="flex items-center gap-3 px-4 py-4">
                <img src="/__mockup/images/qworx-profile-avatar.jpg" alt="" className="size-11 rounded-full object-cover" />
                <div>
                  <p className="text-sm font-bold">ورشة نور للأثاث</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">منذ يومين</p>
                </div>
              </div>
              <p className="px-4 pb-3 text-sm">قطعة جديدة من تصميم وتنفيذ فريقنا.</p>
              <img src="/__mockup/images/qworx-profile-cover.jpg" alt="" className="aspect-[4/3] w-full object-cover" />
            </article>
          </section>
          <div className="flex justify-center pt-3">
            <Camera className="size-4 text-muted-foreground" />
          </div>
        </div>
      </div>
    </main>
  );
}
