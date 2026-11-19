import "./_group.css";

import { useRef, useState } from "react";
import {
  BadgeCheck,
  Bookmark,
  Camera,
  ChevronLeft,
  ImagePlus,
  MapPin,
  MessageCircle,
  Pencil,
  Phone,
  Share2,
  Star,
  Wrench,
} from "lucide-react";

type ProfileTab = "posts" | "gallery";

export function Refresh() {
  const [tab, setTab] = useState<ProfileTab>("posts");
  const [editOpen, setEditOpen] = useState(false);
  const [mediaMenu, setMediaMenu] = useState(false);
  const [composerOpen, setComposerOpen] = useState(false);
  const [caption, setCaption] = useState("");
  const [published, setPublished] = useState(false);
  const coverInput = useRef<HTMLInputElement>(null);
  const avatarInput = useRef<HTMLInputElement>(null);
  const postInput = useRef<HTMLInputElement>(null);

  const publish = () => {
    if (caption.trim()) {
      setPublished(true);
      setComposerOpen(false);
      setCaption("");
    }
  };

  return (
    <main dir="rtl" className="min-h-[100dvh] overflow-x-hidden bg-[#f5f0e9] pb-8 text-[#29251f]">
      <div className="mx-auto w-full max-w-[430px]">
        <section className="relative">
          <div className="relative h-[188px] overflow-hidden bg-[#d7c4ad]">
            <img
              src="/__mockup/images/qworx-profile-cover.jpg"
              alt="مساحة العمل في ورشة نور"
              className="size-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-[#17140f]/20 via-transparent to-[#17140f]/25" />
            <span className="absolute start-4 top-4 rounded-full border border-white/50 bg-[#29251f]/45 px-3 py-1 text-[10px] font-bold tracking-wide text-white backdrop-blur-sm">
              QWORX · ورشة موثّقة
            </span>
            <input ref={coverInput} type="file" accept="image/*" className="sr-only" aria-label="تغيير صورة الغلاف" />
            <button
              type="button"
              onClick={() => coverInput.current?.click()}
              aria-label="تغيير صورة الغلاف"
              className="absolute bottom-3 end-3 flex size-9 items-center justify-center rounded-full border border-white/70 bg-[#29251f]/55 text-white backdrop-blur-sm transition-transform active:scale-95"
            >
              <Camera className="size-4" />
            </button>
            <button
              type="button"
              onClick={() => setEditOpen(true)}
              aria-label="تعديل تفاصيل الملف الشخصي"
              className="absolute bottom-3 start-3 flex size-9 items-center justify-center rounded-full border border-white/70 bg-[#29251f]/55 text-white backdrop-blur-sm transition-transform active:scale-95"
            >
              <Pencil className="size-4" />
            </button>
          </div>

          <div className="relative -mt-[49px] flex flex-col items-center px-5 text-center">
            <div className="relative">
              <img
                src="/__mockup/images/qworx-profile-avatar.jpg"
                alt="صورة ورشة نور للأثاث"
                className="size-[98px] rounded-full border-[5px] border-[#f5f0e9] object-cover shadow-[0_4px_14px_rgba(36,29,20,.18)]"
              />
              <input ref={avatarInput} type="file" accept="image/*" className="sr-only" aria-label="تغيير الصورة الشخصية" />
              <button
                type="button"
                onClick={() => avatarInput.current?.click()}
                aria-label="تغيير الصورة الشخصية"
                className="absolute bottom-0 end-0 flex size-8 items-center justify-center rounded-full border-2 border-[#f5f0e9] bg-[#8c6748] text-white"
              >
                <Camera className="size-3.5" />
              </button>
            </div>
            <div className="mt-2 flex items-center gap-1.5">
              <h1 className="text-[22px] font-extrabold tracking-tight">ورشة نور للأثاث</h1>
              <BadgeCheck className="size-[17px] fill-[#8c6748] text-[#f5f0e9]" />
            </div>
            <p className="mt-1 max-w-[320px] text-[12px] leading-5 text-[#766c5f]">
              تصميم وتنفيذ أثاث منزلي حسب الطلب، بحرفةٍ تعيش طويلاً.
            </p>
            <p className="mt-2 flex items-center gap-1 text-[11px] font-medium text-[#766c5f]">
              <MapPin className="size-3.5 text-[#8c6748]" /> الجزائر العاصمة
              <span className="mx-1 text-[#b5a895]">·</span>
              <Phone className="size-3 text-[#8c6748]" /> 0550 12 34 56
            </p>
            <div className="mt-2 flex items-center gap-1.5 text-[12px] font-bold">
              <span>4.8</span>
              <span className="inline-flex items-center gap-[2px] text-[#b47b37]" aria-label="تقييم 4.8 من 5">
                {[1, 2, 3, 4, 5].map((star) => (
                  <Star key={star} className={`size-3 ${star === 5 ? "fill-[#b47b37]/55" : "fill-current"}`} />
                ))}
              </span>
              <span className="font-medium text-[#8b8174]">· 26 تقييماً</span>
            </div>
            <div className="mt-3 flex items-center gap-5 text-[11px] text-[#71675b]">
              <span><b className="text-[#29251f]">18</b> منشوراً</span>
              <span><b className="text-[#29251f]">340</b> مهتماً</span>
              <span><b className="text-[#29251f]">7</b> سنوات خبرة</span>
            </div>
          </div>
        </section>

        <div className="mt-4 space-y-3 px-4">
          <button
            type="button"
            className="flex min-h-[52px] w-full items-center justify-between rounded-2xl border-2 border-[#29251f] bg-[#d9c2a5] px-4 text-[13px] font-extrabold shadow-[0_3px_0_#29251f] transition-transform active:translate-y-0.5 active:shadow-none"
            onClick={() => setEditOpen(true)}
          >
            <span className="flex items-center gap-2"><Wrench className="size-[17px]" /> إدارة الورشة</span>
            <ChevronLeft className="size-4" />
          </button>
          <div className="flex gap-2">
            <a href="tel:0550123456" className="flex min-h-10 flex-1 items-center justify-center gap-2 rounded-xl border border-[#e3d7c8] bg-[#fbf8f3] text-[11px] font-bold text-[#574c3e]">
              <Phone className="size-3.5" /> اتصال مباشر
            </a>
            <button type="button" onClick={() => setEditOpen(true)} className="flex min-h-10 flex-1 items-center justify-center gap-2 rounded-xl border border-[#e3d7c8] bg-[#fbf8f3] text-[11px] font-bold text-[#574c3e]">
              <MessageCircle className="size-3.5" /> روابط التواصل
            </button>
            <button type="button" onClick={() => setTab("gallery")} className="flex min-h-10 flex-1 items-center justify-center gap-2 rounded-xl border border-[#e3d7c8] bg-[#fbf8f3] text-[11px] font-bold text-[#574c3e]">
              <Bookmark className="size-3.5" /> أعمالنا
            </button>
          </div>

          <div className="grid grid-cols-2 rounded-2xl bg-[#e9e1d6] p-1">
            {(["posts", "gallery"] as const).map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setTab(item)}
                aria-pressed={tab === item}
                className={`rounded-xl px-3 py-2.5 text-[12px] font-bold transition-colors ${tab === item ? "bg-[#fbf8f3] text-[#29251f] shadow-[0_1px_4px_rgba(38,29,18,.1)]" : "text-[#82786c]"}`}
              >
                {item === "posts" ? "المنشورات" : "معرض الأعمال"}
              </button>
            ))}
          </div>

          {tab === "posts" ? (
            <section className="-mx-4 border-t border-[#e5dacc] bg-[#fbf8f3]">
              <div className="flex items-center gap-3 px-4 py-4">
                <img src="/__mockup/images/qworx-profile-avatar.jpg" alt="" className="size-10 rounded-full object-cover" />
                <button
                  type="button"
                  onClick={() => setComposerOpen(true)}
                  className="flex h-[50px] min-w-0 flex-1 items-center rounded-[18px] border-[3px] border-[#29251f] bg-[#fbf8f3] px-4 text-start text-[12px] font-semibold text-[#898176] shadow-[0_3px_0_#29251f] active:translate-y-0.5 active:shadow-none"
                >
                  شارك عملاً أو فكرة…
                </button>
                <div className="relative">
                  <input ref={postInput} type="file" accept="image/*" className="sr-only" aria-label="إضافة صورة للمنشور" />
                  <button
                    type="button"
                    aria-label="إضافة صورة للمنشور"
                    aria-expanded={mediaMenu}
                    onClick={() => setMediaMenu((open) => !open)}
                    className="flex size-[50px] items-center justify-center rounded-full border-[3px] border-[#29251f] bg-[#f1e8dc] text-[#594938] shadow-[0_3px_0_#29251f] active:translate-y-0.5 active:shadow-none"
                  >
                    <ImagePlus className="size-[19px]" />
                  </button>
                  {mediaMenu ? (
                    <div className="absolute end-0 top-14 z-10 w-36 rounded-xl border border-[#e8ddcf] bg-[#fbf8f3] p-1 shadow-lg">
                      <button type="button" onClick={() => { postInput.current?.click(); setMediaMenu(false); }} className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-[11px] font-semibold hover:bg-[#f1e8dc]">
                        <ImagePlus className="size-4" /> إضافة صورة
                      </button>
                    </div>
                  ) : null}
                </div>
              </div>

              {composerOpen ? (
                <div className="mx-4 mb-4 rounded-2xl border border-[#e5dacc] bg-[#f7f1e8] p-3">
                  <textarea value={caption} onChange={(event) => setCaption(event.target.value)} autoFocus placeholder="احكِ عن قطعة تعملون عليها…" className="min-h-[76px] w-full resize-none bg-transparent text-[13px] leading-6 outline-none placeholder:text-[#978b7d]" />
                  <div className="flex items-center justify-between border-t border-[#e4d8c9] pt-2">
                    <button type="button" onClick={() => postInput.current?.click()} className="flex items-center gap-1.5 text-[11px] font-semibold text-[#766c5f]"><ImagePlus className="size-4" /> صورة</button>
                    <div className="flex gap-2">
                      <button type="button" onClick={() => setComposerOpen(false)} className="rounded-lg px-3 py-2 text-[11px] font-bold text-[#766c5f]">إلغاء</button>
                      <button type="button" onClick={publish} disabled={!caption.trim()} className="rounded-lg bg-[#29251f] px-4 py-2 text-[11px] font-bold text-[#f8f3eb] disabled:opacity-40">نشر</button>
                    </div>
                  </div>
                </div>
              ) : null}

              {published ? (
                <article className="border-t border-[#e8dfd4] px-4 py-4">
                  <div className="flex items-center gap-3">
                    <img src="/__mockup/images/qworx-profile-avatar.jpg" alt="" className="size-10 rounded-full object-cover" />
                    <div><p className="text-[12px] font-bold">ورشة نور للأثاث</p><p className="mt-0.5 text-[10px] text-[#8b8174]">الآن · الجزائر العاصمة</p></div>
                  </div>
                  <p className="mt-3 text-[13px] leading-6">{caption || "منشور جديد من الورشة"}</p>
                  <div className="mt-3 flex gap-4 text-[11px] font-semibold text-[#776c5e]"><span>إعجاب</span><span>تعليق</span><button type="button" className="flex items-center gap-1"><Share2 className="size-3" /> مشاركة</button></div>
                </article>
              ) : null}

              <article className="border-t border-[#e8dfd4] pb-4">
                <div className="flex items-center gap-3 px-4 py-4">
                  <img src="/__mockup/images/qworx-profile-avatar.jpg" alt="" className="size-10 rounded-full object-cover" />
                  <div className="min-w-0 flex-1">
                    <p className="text-[12.5px] font-bold">ورشة نور للأثاث</p>
                    <p className="mt-1 text-[10.5px] text-[#8b8174]">منذ يومين · الجزائر العاصمة</p>
                  </div>
                  <BadgeCheck className="size-4 text-[#8c6748]" />
                </div>
                <p className="px-4 pb-3 text-[12.5px] leading-5 text-[#51483d]">تفاصيل من قطعة جديدة صُنعت يدوياً في ورشتنا. نختار الخشب بعناية، ونترك جماله الطبيعي يتكلم.</p>
                <img src="/__mockup/images/qworx-profile-cover.jpg" alt="أثاث من تنفيذ ورشة نور" className="aspect-[4/3] w-full object-cover" />
                <div className="flex items-center justify-between px-4 pt-3 text-[10.5px] font-medium text-[#83796d]">
                  <span>١٢ إعجاباً · ٣ تعليقات</span>
                  <button type="button" onClick={() => setPublished(true)} className="flex items-center gap-1"><Share2 className="size-3.5" /> مشاركة</button>
                </div>
              </article>
            </section>
          ) : (
            <section className="grid grid-cols-2 gap-2 pb-2">
              {[
                ["كنبة بتفصيل خاص", "/__mockup/images/qworx-profile-cover.jpg"],
                ["حرفة من قلب الورشة", "/__mockup/images/qworx-profile-avatar.jpg"],
                ["تصميم يليق بالبيت", "/__mockup/images/qworx-profile-cover.jpg"],
                ["تفاصيل تصنع الفرق", "/__mockup/images/qworx-profile-avatar.jpg"],
              ].map(([title, image], index) => (
                <article key={`${title}-${index}`} className="overflow-hidden rounded-2xl border border-[#e7dccf] bg-[#fbf8f3]">
                  <img src={image} alt={title} className="aspect-square w-full object-cover" />
                  <p className="p-2.5 text-[11px] font-bold">{title}</p>
                </article>
              ))}
            </section>
          )}
        </div>

        {editOpen ? (
          <div role="dialog" aria-modal="true" aria-labelledby="edit-profile-title" className="fixed inset-0 z-30 flex items-end justify-center bg-[#211b14]/45 p-3 sm:items-center">
            <section className="w-full max-w-[410px] rounded-[26px] border border-[#e4d8c9] bg-[#fbf8f3] p-5 shadow-[0_18px_60px_rgba(31,24,17,.25)]">
              <div className="flex items-center justify-between">
                <h2 id="edit-profile-title" className="text-[17px] font-extrabold">تفاصيل الملف الشخصي</h2>
                <button type="button" onClick={() => setEditOpen(false)} aria-label="إغلاق" className="flex size-8 items-center justify-center rounded-full bg-[#eee5da] text-lg">×</button>
              </div>
              <div className="mt-4 space-y-3">
                <label className="block text-[11px] font-bold text-[#766c5f]">اسم الورشة<input defaultValue="ورشة نور للأثاث" className="mt-1.5 h-11 w-full rounded-xl border border-[#e2d6c7] bg-[#f7f1e8] px-3 text-[13px] text-[#29251f] outline-none focus:border-[#9a7655]" /></label>
                <label className="block text-[11px] font-bold text-[#766c5f]">نبذة عن العمل<textarea defaultValue="تصميم وتنفيذ أثاث منزلي حسب الطلب، بحرفةٍ تعيش طويلاً." className="mt-1.5 min-h-[70px] w-full rounded-xl border border-[#e2d6c7] bg-[#f7f1e8] p-3 text-[12px] leading-5 text-[#29251f] outline-none focus:border-[#9a7655]" /></label>
                <label className="block text-[11px] font-bold text-[#766c5f]">المدينة ورقم الهاتف<input defaultValue="الجزائر العاصمة · 0550 12 34 56" className="mt-1.5 h-11 w-full rounded-xl border border-[#e2d6c7] bg-[#f7f1e8] px-3 text-[12px] text-[#29251f] outline-none focus:border-[#9a7655]" /></label>
                <label className="block text-[11px] font-bold text-[#766c5f]">روابط التواصل<input defaultValue="facebook.com/warshat.nour" className="mt-1.5 h-11 w-full rounded-xl border border-[#e2d6c7] bg-[#f7f1e8] px-3 text-[12px] text-[#29251f] outline-none focus:border-[#9a7655]" /></label>
              </div>
              <button type="button" onClick={() => setEditOpen(false)} className="mt-4 w-full rounded-xl bg-[#29251f] py-3 text-[12px] font-bold text-[#f8f3eb]">حفظ التغييرات</button>
            </section>
          </div>
        ) : null}
      </div>
    </main>
  );
}
