import { useState } from "react";
import {
  BadgeCheck,
  ChevronLeft,
  Clock3,
  MapPin,
  MessageCircle,
  Pencil,
  Phone,
  Share2,
  Star,
  Wrench,
  X,
} from "lucide-react";

type ProfileDetails = {
  name: string;
  description: string;
  city: string;
  phone: string;
  hours: string;
};

const initialDetails: ProfileDetails = {
  name: "ورشة نور للأثاث",
  description: "تصميم وتنفيذ أثاث منزلي حسب الطلب، بحرفةٍ تعيش طويلاً.",
  city: "الجزائر العاصمة",
  phone: "0550 12 34 56",
  hours: "السبت – الخميس · 09:00 — 18:00",
};

export function DetailsRefresh() {
  const [details, setDetails] = useState(initialDetails);
  const [draft, setDraft] = useState(initialDetails);
  const [editing, setEditing] = useState(false);
  const [notice, setNotice] = useState("");

  const openEditor = () => {
    setDraft(details);
    setEditing(true);
  };

  const saveDetails = () => {
    setDetails(draft);
    setEditing(false);
    setNotice("تم حفظ تفاصيل الورشة");
    window.setTimeout(() => setNotice(""), 2600);
  };

  const shareProfile = async () => {
    try {
      if (navigator.share) {
        await navigator.share({ title: details.name, text: details.description, url: window.location.href });
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(window.location.href);
        setNotice("نُسخ رابط الورشة");
        window.setTimeout(() => setNotice(""), 2600);
      }
    } catch {
      // The visitor may dismiss the native share sheet.
    }
  };

  return (
    <main dir="rtl" className="min-h-[100dvh] overflow-x-hidden bg-[#f3eee5] px-4 pb-10 pt-5 text-[#342d24]">
      <div className="mx-auto w-full max-w-[460px]">
        <header className="mb-4 flex items-center justify-between">
          <div>
            <p className="text-[10px] font-bold tracking-[.22em] text-[#9b7958]">QWORX / ورشتي</p>
            <h1 className="mt-1 text-[19px] font-extrabold">ملف الورشة</h1>
          </div>
          <button type="button" onClick={shareProfile} aria-label="مشاركة الملف" className="flex size-10 items-center justify-center rounded-full border border-[#e5d9c9] bg-[#fbf8f2] text-[#70583f] transition-transform active:scale-95">
            <Share2 className="size-4" />
          </button>
        </header>

        <section className="overflow-hidden rounded-[26px] border border-[#e4d7c6] bg-[#fbf8f2] shadow-[0_12px_35px_rgba(70,52,31,.07)]">
          <div className="relative h-[178px] overflow-hidden bg-[#cbb59a]">
            <img src="/__mockup/images/qworx-profile-cover.jpg" alt="مساحة العمل في ورشة نور" className="size-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#211b14]/65 via-[#211b14]/5 to-[#211b14]/10" />
            <div className="absolute bottom-4 right-5 flex items-center gap-2 text-white">
              <span className="flex size-8 items-center justify-center rounded-full border border-white/45 bg-white/15 backdrop-blur-sm"><Wrench className="size-4" /></span>
              <span className="text-[11px] font-bold tracking-wide">حرفة محلية · منذ ٧ سنوات</span>
            </div>
            <button type="button" onClick={openEditor} aria-label="تعديل تفاصيل الورشة" className="absolute left-4 top-4 flex size-9 items-center justify-center rounded-full border border-white/55 bg-[#33291e]/40 text-white backdrop-blur-sm">
              <Pencil className="size-4" />
            </button>
          </div>

          <div className="px-5 pb-5">
            <div className="-mt-9 flex items-end justify-between">
              <div className="relative">
                <img src="/__mockup/images/qworx-profile-avatar.jpg" alt="شعار ورشة نور للأثاث" className="size-[76px] rounded-[23px] border-[4px] border-[#fbf8f2] object-cover shadow-md" />
                <span className="absolute -bottom-1 -left-1 flex size-6 items-center justify-center rounded-full border-2 border-[#fbf8f2] bg-[#69806d] text-white" title="ورشة موثّقة">
                  <BadgeCheck className="size-3.5" />
                </span>
              </div>
              <div className="mb-1 flex items-center gap-1.5 rounded-full bg-[#f1e8dc] px-3 py-1.5 text-[11px] font-bold text-[#80603e]">
                <span className="flex items-center gap-1"><Star className="size-3.5 fill-[#b17d3e] text-[#b17d3e]" /> 4.8</span>
                <span className="text-[#bdad99]">/</span>
                <span className="text-[#766b5e]">26 تقييماً</span>
              </div>
            </div>

            <div className="mt-3">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-[22px] font-extrabold tracking-tight">{details.name}</h2>
                <BadgeCheck className="size-[18px] fill-[#72836f] text-[#fbf8f2]" />
              </div>
              <p className="mt-1.5 max-w-[350px] text-[12px] leading-[1.9] text-[#766b5e]">{details.description}</p>
            </div>

            <div className="my-4 h-px bg-[#e9dfd2]" />
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#f1e8dc] text-[#8b6947]"><MapPin className="size-4" /></span>
                <div className="min-w-0">
                  <p className="text-[9px] font-bold tracking-[.12em] text-[#a39584]">الموقع</p>
                  <p className="mt-0.5 text-[12px] font-bold">{details.city}</p>
                </div>
                <span className="mr-auto rounded-full border border-[#e8ddce] px-2.5 py-1 text-[9px] font-bold text-[#8b755c]">الجزائر</span>
              </div>
              <a href={`tel:${details.phone.replace(/\s/g, "")}`} className="flex items-center gap-3 rounded-xl text-inherit no-underline">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#f1e8dc] text-[#8b6947]"><Phone className="size-4" /></span>
                <div>
                  <p className="text-[9px] font-bold tracking-[.12em] text-[#a39584]">اتصال مباشر</p>
                  <p className="mt-0.5 text-[12px] font-bold" dir="ltr">{details.phone}</p>
                </div>
                <ChevronLeft className="mr-auto size-4 text-[#b0a18f]" />
              </a>
              <div className="flex items-center gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#f1e8dc] text-[#8b6947]"><Clock3 className="size-4" /></span>
                <div>
                  <p className="text-[9px] font-bold tracking-[.12em] text-[#a39584]">ساعات العمل</p>
                  <p className="mt-0.5 text-[11px] font-semibold text-[#5f5549]">{details.hours}</p>
                </div>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-[1fr_1fr_auto] gap-2">
              <a href={`tel:${details.phone.replace(/\s/g, "")}`} className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#3c352c] px-3 text-[11px] font-bold text-[#f8f2e8] no-underline transition-transform active:scale-[.98]">
                <Phone className="size-3.5" /> اتصل بالورشة
              </a>
              <button type="button" onClick={() => setNotice("تواصل معنا عبر الاتصال المباشر")} className="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[#e4d7c6] bg-[#f7f1e8] px-3 text-[11px] font-bold text-[#64533f] transition-transform active:scale-[.98]">
                <MessageCircle className="size-3.5" /> راسلنا
              </button>
              <button type="button" onClick={openEditor} aria-label="إدارة تفاصيل الورشة" className="flex min-h-11 w-11 items-center justify-center rounded-xl border border-[#e4d7c6] bg-[#f7f1e8] text-[#64533f] transition-transform active:scale-[.98]">
                <Pencil className="size-4" />
              </button>
            </div>
          </div>
        </section>

        <section className="mt-3 flex items-center justify-between rounded-2xl border border-[#e6dacb] bg-[#eee5d9] px-4 py-3">
          <div>
            <p className="text-[10px] font-bold text-[#857461]">نبذة عن الورشة</p>
            <p className="mt-1 text-[11px] text-[#64594c]">أثاث يُصنع على مهل، ليبقى في البيت طويلاً.</p>
          </div>
          <div className="text-left">
            <p className="text-[16px] font-extrabold leading-none">18</p>
            <p className="mt-1 text-[9px] font-semibold text-[#887b69]">عملاً منشوراً</p>
          </div>
        </section>

        {notice ? <div role="status" className="fixed bottom-5 left-1/2 z-20 -translate-x-1/2 rounded-full bg-[#3c352c] px-4 py-2.5 text-[11px] font-bold text-[#fbf8f2] shadow-lg">{notice}</div> : null}

        {editing ? (
          <div role="dialog" aria-modal="true" aria-labelledby="details-title" className="fixed inset-0 z-30 flex items-end justify-center bg-[#292219]/45 p-3 sm:items-center">
            <section className="w-full max-w-[430px] rounded-[26px] border border-[#e7dbcb] bg-[#fbf8f2] p-5 shadow-[0_20px_65px_rgba(38,28,17,.24)]">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[9px] font-bold tracking-[.18em] text-[#9a7958]">إدارة الملف</p>
                  <h2 id="details-title" className="mt-1 text-[17px] font-extrabold">تفاصيل الورشة</h2>
                </div>
                <button type="button" onClick={() => setEditing(false)} aria-label="إغلاق" className="flex size-9 items-center justify-center rounded-full bg-[#f0e8dc] text-[#665744]"><X className="size-4" /></button>
              </div>
              <div className="mt-5 space-y-3">
                {([
                  ["name", "اسم الورشة"],
                  ["description", "نبذة قصيرة"],
                  ["city", "المدينة"],
                  ["phone", "رقم الهاتف"],
                  ["hours", "ساعات العمل"],
                ] as const).map(([key, label]) => (
                  <label key={key} className="block text-[10px] font-bold text-[#817363]">
                    {label}
                    {key === "description" ? (
                      <textarea value={draft[key]} onChange={(event) => setDraft({ ...draft, [key]: event.target.value })} rows={3} className="mt-1.5 w-full resize-none rounded-xl border border-[#e6dacb] bg-[#f7f2ea] px-3 py-2.5 text-[12px] leading-5 text-[#342d24] outline-none focus:border-[#a4805d]" />
                    ) : (
                      <input value={draft[key]} onChange={(event) => setDraft({ ...draft, [key]: event.target.value })} className="mt-1.5 h-11 w-full rounded-xl border border-[#e6dacb] bg-[#f7f2ea] px-3 text-[12px] text-[#342d24] outline-none focus:border-[#a4805d]" />
                    )}
                  </label>
                ))}
              </div>
              <div className="mt-5 flex gap-2">
                <button type="button" onClick={() => setEditing(false)} className="min-h-11 flex-1 rounded-xl border border-[#e5d9c9] text-[11px] font-bold text-[#756957]">إلغاء</button>
                <button type="button" onClick={saveDetails} disabled={!draft.name.trim()} className="min-h-11 flex-[1.5] rounded-xl bg-[#3c352c] text-[11px] font-bold text-[#fbf8f2] disabled:opacity-40">حفظ التفاصيل</button>
              </div>
            </section>
          </div>
        ) : null}
      </div>
    </main>
  );
}
