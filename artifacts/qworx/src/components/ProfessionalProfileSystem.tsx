import { useClerk } from "@clerk/react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useRequestUploadUrl } from "@workspace/api-client-react";
import {
  ArrowLeft, ArrowRight, Bookmark, BriefcaseBusiness, Building2, Boxes,
  ExternalLink, MapPin, MessageCircle, PackageCheck, Phone, Settings, Truck, UsersRound,
  Wrench, LogOut, Store, Image as ImageIcon,
} from "lucide-react";
import { useState } from "react";

import { FeedComposer } from "@/components/ProfessionalFeed";
import { ConnectedPostCard } from "@/components/QworxPostCard";
import { LanguageSelector } from "@/components/LanguageSelector";
import { ProfileEditor, ProfileImageQuickEdit, profileImageUrl } from "@/components/ProfileEditor";
import { QworxBottomNav } from "@/components/QworxBottomNav";
import { useI18n } from "@/lib/i18n";
import { useProfession } from "@/lib/profession";
import { useQworxState, type QworxProfile, type QworxState } from "@/lib/qworx";
import coverImage from "@/assets/feed-workshop-sofa.jpg";
import showroomImage from "@/assets/feed-showroom.jpg";
import woodImage from "@/assets/mat-wood.jpg";
import customImage from "@/assets/feed-worker-sofa.jpg";

type TabKey = "posts" | "works" | "tools" | "relationships";
type GalleryItem = { id: string; title: string; category: string; image: string };
const galleryKey = "qworx.workshop.profile.works.v1";
const defaultGallery: GalleryItem[] = [
  { id: "work-sofa", title: "تجديد أريكة", category: "الأرائك", image: coverImage },
  { id: "work-bedroom", title: "تجهيز غرفة عرض", category: "غرف النوم", image: showroomImage },
  { id: "work-kitchen", title: "تشطيب خشبي", category: "الأخشاب", image: woodImage },
  { id: "work-custom", title: "قطعة حسب الطلب", category: "أعمال خاصة", image: customImage },
];

function readGallery(): GalleryItem[] {
  try {
    const saved = localStorage.getItem(galleryKey);
    return saved ? (JSON.parse(saved) as GalleryItem[]) : defaultGallery;
  } catch {
    return defaultGallery;
  }
}

const roleLabels: Record<string, string> = {
  workshopOwner: "صاحب ورشة", supplier: "مورد", worker: "حرفي",
  sewing: "ورشة خياطة", wood: "متخصص خشب", metal: "متخصص معادن",
  transporter: "ناقل", showroom: "معرض أثاث",
};

function ProfileTabs({ active, onChange, role }: { active: TabKey; onChange: (tab: TabKey) => void; role: string }) {
  const tabs: Array<{ key: TabKey; label: string; icon: typeof ImageIcon }> = [
    { key: "posts", label: "المنشورات", icon: MessageCircle },
    { key: "works", label: role === "supplier" ? "الكتالوج" : role === "showroom" ? "المجموعة" : "الأعمال", icon: ImageIcon },
    { key: "tools", label: "الأدوات", icon: Wrench },
    { key: "relationships", label: "العلاقات", icon: UsersRound },
  ];
  return (
    <div className="sticky top-0 z-10 -mx-4 border-y border-border bg-background/95 px-4 backdrop-blur" data-testid="profile-tabs">
      <div className="flex gap-1 overflow-x-auto">
        {tabs.map(({ key, label, icon: Icon }) => (
          <button type="button" key={key} onClick={() => onChange(key)} aria-pressed={active === key}
            data-testid={`button-profile-tab-${key}`}
            className={`flex min-h-12 shrink-0 items-center gap-2 border-b-2 px-3 text-xs font-bold transition-colors ${active === key ? "border-primary text-foreground" : "border-transparent text-muted-foreground"}`}>
            <Icon className="size-4" />{label}
          </button>
        ))}
      </div>
    </div>
  );
}

function ProfileHero({ profile, editable, backTo }: { profile: QworxProfile; editable: boolean; backTo?: "/" }) {
  const role = roleLabels[profile.role] ?? "محترف";
  const avatar = profileImageUrl(profile.avatarUrl);
  const cover = profileImageUrl(profile.coverUrl);
  return (
    <header className="overflow-hidden rounded-b-[28px] border-b border-border bg-card sm:rounded-[28px] sm:border">
      <div className="relative h-36 bg-surface sm:h-48">
        {cover ? <img src={cover} alt="" className="size-full object-cover" data-testid="img-profile-cover" /> : null}
        <div className="absolute inset-0 bg-gradient-to-t from-foreground/35 to-transparent" />
        {backTo ? <Link to={backTo} aria-label="العودة إلى الرئيسية" data-testid="link-profile-home"
          className="absolute start-3 top-3 flex size-10 items-center justify-center rounded-full bg-background/90"><ArrowRight className="size-4 rtl:rotate-180" /></Link> : null}
        {editable ? <div className="absolute end-3 top-3"><ProfileEditor triggerStyle="icon" /></div> : null}
        {editable ? <div className="absolute end-3 bottom-3"><ProfileImageQuickEdit kind="cover" /></div> : null}
      </div>
      <div className="px-4 pb-5">
        <div className="relative -mt-12 mx-auto w-fit">
          {avatar ? <img src={avatar} alt={profile.name} className="size-24 rounded-full border-4 border-card bg-surface object-cover shadow-md" data-testid="img-profile-avatar" /> :
            <span className="flex size-24 items-center justify-center rounded-full border-4 border-card bg-primary/10 text-3xl font-extrabold text-primary" data-testid="img-profile-avatar">{profile.name.slice(0, 1)}</span>}
          {editable ? <div className="absolute bottom-0 end-0"><ProfileImageQuickEdit kind="avatar" /></div> : null}
        </div>
        <div className="mt-3 text-center">
          <p className="text-[10px] font-extrabold uppercase tracking-[.16em] text-primary">{role}</p>
          <h1 className="mt-1 truncate text-xl font-extrabold tracking-tight" data-testid="text-profile-name">{profile.storeName || profile.name}</h1>
          {profile.bio ? <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-secondary-foreground" data-testid="text-profile-bio">{profile.bio}</p> : null}
          <div className="mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs text-muted-foreground">
            {profile.city ? <span className="inline-flex items-center gap-1.5" data-testid="text-profile-city"><MapPin className="size-3.5" />{profile.city}</span> : null}
            {profile.phone ? <a href={`tel:${profile.phone.replace(/\s/g, "")}`} className="inline-flex items-center gap-1.5 font-bold text-foreground" data-testid="link-profile-phone"><Phone className="size-3.5" />{profile.phone}</a> : null}
          </div>
          {profile.specialties?.length ? <div className="mt-3 flex flex-wrap justify-center gap-1.5">{profile.specialties.map((skill) =>
            <span key={skill} className="rounded-full bg-surface px-3 py-1.5 text-[10px] font-bold text-secondary-foreground">{skill}</span>)}</div> : null}
          {(profile.profileDetails?.availability || profile.profileDetails?.experienceYears) ? <div className="mt-3 flex flex-wrap justify-center gap-2">
            {profile.profileDetails.availability ? <span data-testid="status-profile-availability" className="rounded-full bg-primary/10 px-3 py-1.5 text-[10px] font-bold text-primary">
              {profile.profileDetails.availability === "available" ? "متاح للعمل" : profile.profileDetails.availability === "busy" ? "مشغول حالياً" : "غير متاح"}
            </span> : null}
            {profile.profileDetails.experienceYears ? <span data-testid="text-profile-experience" className="rounded-full bg-surface px-3 py-1.5 text-[10px] font-bold text-secondary-foreground">{profile.profileDetails.experienceYears} سنوات خبرة</span> : null}
          </div> : null}
          {profile.socialLinks ? <div className="mt-3 flex flex-wrap justify-center gap-2">{Object.entries(profile.socialLinks).filter(([, url]) => url).map(([platform, url]) =>
            <a key={platform} href={url} target="_blank" rel="noreferrer" data-testid={`link-profile-social-${platform}`} className="inline-flex items-center gap-1 rounded-full border border-border px-3 py-1.5 text-[10px] font-bold capitalize"><ExternalLink className="size-3" />{platform}</a>)}</div> : null}
        </div>
      </div>
    </header>
  );
}

function ToolsPanel({ profile, state }: { profile: QworxProfile; state: QworxState }) {
  const links: Array<{ label: string; to: string; icon: typeof Wrench; id: string }> = [];
  if (profile.role === "workshopOwner") {
    links.push({ label: "إدارة الورشة", to: "/management", icon: Wrench, id: "link-manage-workshop" });
    links.push({ label: "الموردون المحفوظون", to: "/suppliers/favorites", icon: Bookmark, id: "link-saved-suppliers" });
  }
  if (profile.role === "supplier") {
    links.push({ label: "إدارة المتجر والكتالوج", to: "/suppliers/$supplierId", icon: Store, id: "link-manage-supplier-store" });
  }
  if (profile.role === "worker") {
    links.push({ label: "سوق العمل والفرص", to: "/artisan/opportunities", icon: BriefcaseBusiness, id: "link-artisan-opportunities" });
    links.push({ label: "أعمالي", to: "/artisan/work", icon: ImageIcon, id: "link-artisan-work" });
    links.push({ label: "التخصصات", to: "/artisan/specialty", icon: PackageCheck, id: "link-artisan-specialties" });
  }
  const details = profile.profileDetails;
  return (
    <section className="space-y-3" data-testid="section-profile-tools">
      {profile.role === "supplier" ? links.map(({ label, icon: Icon, id }) => (
        <Link key={id} to="/suppliers/$supplierId/manage" params={{ supplierId: profile.id }} search={{ tab: undefined }} data-testid={id}
          className="flex min-h-14 items-center gap-3 rounded-2xl bg-primary px-4 font-bold text-primary-foreground"><Icon className="size-4" />{label}<ArrowLeft className="ms-auto size-4 rtl:rotate-180" /></Link>
      )) : links.map(({ label, to, icon: Icon, id }) => (
        <Link key={id} to={to as never} data-testid={id} className="flex min-h-14 items-center gap-3 rounded-2xl border border-border bg-card px-4 text-sm font-bold">
          <Icon className="size-4 text-primary" />{label}<ArrowLeft className="ms-auto size-4 rtl:rotate-180" /></Link>
      ))}
      {profile.role === "transporter" ? <div className="rounded-2xl border border-border bg-card p-4" data-testid="section-transporter-details">
        <h2 className="flex items-center gap-2 text-sm font-extrabold"><Truck className="size-4 text-primary" />معلومات النقل والرحلات</h2>
        <dl className="mt-3 grid grid-cols-2 gap-3 text-xs">
          <div><dt className="text-muted-foreground">نوع المركبة</dt><dd className="mt-1 font-bold">{details?.vehicleType || "غير محدد"}</dd></div>
          <div><dt className="text-muted-foreground">الحمولة</dt><dd className="mt-1 font-bold">{details?.loadCapacity || "غير محددة"}</dd></div>
          <div className="col-span-2"><dt className="text-muted-foreground">المسارات المعتادة</dt><dd className="mt-1 font-bold">{details?.regularRoutes?.join("، ") || "تواصل لتحديد المسار"}</dd></div>
        </dl>
      </div> : null}
      {profile.role === "showroom" ? <div className="rounded-2xl border border-border bg-card p-4" data-testid="section-showroom-tools">
        <h2 className="flex items-center gap-2 text-sm font-extrabold"><Building2 className="size-4 text-primary" />المعرض والشراء</h2>
        <p className="mt-2 text-xs text-muted-foreground">{details?.showroomCategories?.join("، ") || "تواصل لمعرفة المجموعة المتاحة"}</p>
        {profile.phone ? <a href={`tel:${profile.phone.replace(/\s/g, "")}`} data-testid="link-contact-showroom" className="mt-3 flex items-center justify-center gap-2 rounded-xl bg-foreground py-3 text-xs font-bold text-background"><Phone className="size-4" />اتصل بالمعرض</a> : null}
      </div> : null}
      {profile.role === "workshopOwner" && state.workshop ? <div className="rounded-2xl border border-border bg-card p-4">
        <p className="text-xs text-muted-foreground">الورشة المرتبطة</p><p className="mt-1 font-extrabold">{state.workshop.name}</p>
      </div> : null}
    </section>
  );
}

export function ProfessionalProfileSystem({ profileId, authorRole, publicView = false }: { profileId?: string; authorRole?: string; publicView?: boolean }) {
  const { dir } = useI18n();
  const { state, isLoading, isError, refetch } = useQworxState(profileId, authorRole ? { authorRole } : undefined);
  const { clearProfession } = useProfession();
  const { signOut } = useClerk();
  const navigate = useNavigate();
  const [tab, setTab] = useState<TabKey>("posts");
  const [gallery, setGallery] = useState<GalleryItem[]>(() => typeof window === "undefined" ? defaultGallery : readGallery());
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [galleryTitle, setGalleryTitle] = useState("");
  const [galleryCategory, setGalleryCategory] = useState("");
  const [galleryFile, setGalleryFile] = useState<File | null>(null);
  const [galleryError, setGalleryError] = useState("");
  const upload = useRequestUploadUrl();
  const profile = state?.profile;
  const posts = state?.posts ?? [];
  const own = !profileId || Boolean(state?.profile?.id && state.profile.id === profileId);
  const relations = state?.relations ?? [];

  if (isLoading && !profile) return <main dir={dir} className="mx-auto min-h-[70dvh] max-w-2xl space-y-3 p-5"><div className="h-44 animate-pulse rounded-3xl bg-surface" /><div className="h-24 animate-pulse rounded-3xl bg-surface" /><div className="h-48 animate-pulse rounded-3xl bg-surface" /></main>;
  if (isError || !profile) return <main dir={dir} className="mx-auto flex min-h-[70dvh] max-w-md flex-col items-center justify-center p-6 text-center">
    <p role="alert" className="text-sm font-bold">تعذر تحميل الملف الشخصي.</p><button type="button" data-testid="button-profile-retry" onClick={() => void refetch()} className="mt-4 rounded-xl bg-foreground px-4 py-3 text-xs font-bold text-background">حاول مجدداً</button>
    <Link to="/" className="mt-3 text-xs font-bold text-primary">العودة للرئيسية</Link></main>;

  const supplierProducts = (state.supplierProducts ?? []).filter((item) => item.supplierId === profile.id);
  const works = profile.role === "supplier" ? supplierProducts : [];
  return (
    <div dir={dir} className="min-h-[100dvh] bg-background pb-24">
      <main className="mx-auto max-w-2xl space-y-4 px-4 pb-8 pt-3 sm:px-6">
        <ProfileHero profile={profile} editable={own && !publicView} {...(publicView ? { backTo: "/" as const } : {})} />
        {own && !publicView && profile.role === "workshopOwner" ? <Link to="/management" data-testid="link-profile-workshop-dashboard" className="flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-primary px-4 text-sm font-extrabold text-primary-foreground"><Wrench className="size-4" />إدارة الورشة</Link> : null}
        <ProfileTabs active={tab} onChange={setTab} role={profile.role} />
        {tab === "posts" ? <section className="space-y-4" data-testid="section-profile-posts">
          {own && !publicView ? <FeedComposer /> : null}
          {posts.length ? posts.map((post) => <ConnectedPostCard key={post.id} post={post} />) :
            <div className="rounded-2xl border border-dashed border-border bg-card px-5 py-9 text-center"><MessageCircle className="mx-auto size-6 text-muted-foreground" /><p className="mt-2 text-sm font-bold">لا توجد منشورات بعد.</p></div>}
        </section> : null}
        {tab === "works" ? <section data-testid="section-profile-works" className="space-y-3">
          {profile.role === "supplier" ? works.length ? <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{works.map((item) =>
            <article key={item.id} className="overflow-hidden rounded-2xl border border-border bg-card" data-testid={`card-profile-product-${item.id}`}>
              <img src={profileImageUrl(item.mediaUrl)} alt={item.name} className="aspect-[4/3] w-full object-cover" />
              <div className="p-3"><p className="truncate text-xs font-bold">{item.name}</p><p className="mt-1 text-[10px] text-muted-foreground">{item.category}</p></div>
            </article>)}</div> : <div className="rounded-2xl border border-dashed border-border bg-card p-7 text-center"><Boxes className="mx-auto size-6 text-muted-foreground" /><p className="mt-2 text-xs font-bold">لا توجد مواد منشورة بعد.</p></div> :
            profile.role === "worker" ? <div className="space-y-3">
              <div className="flex items-end justify-between"><div><h2 className="text-sm font-extrabold">ملف الأعمال</h2><p className="mt-1 text-[11px] text-muted-foreground">أعمالك المنشورة وتخصصاتك.</p></div>
                <Link to="/artisan/work" data-testid="link-profile-work-market" className="text-[11px] font-bold text-primary">سوق العمل</Link></div>
              {posts.filter((post) => post.mediaUrl).length ? <div className="grid grid-cols-2 gap-3">{posts.filter((post) => post.mediaUrl).map((post) =>
                <article key={post.id} data-testid={`card-profile-artisan-work-${post.id}`} className="overflow-hidden rounded-2xl border border-border bg-card">
                  <img src={post.mediaUrl ?? ""} alt="" className="aspect-square w-full object-cover" />
                  <p className="line-clamp-2 p-3 text-xs font-bold">{post.caption}</p>
                </article>)}</div> : <div className="rounded-2xl border border-dashed border-border bg-card p-5 text-center"><p className="text-xs font-bold">أضف أعمالك من صفحة أعمالي.</p><Link to="/artisan/work" data-testid="link-profile-add-artisan-work" className="mt-2 inline-flex text-xs font-bold text-primary">فتح ملف الأعمال</Link></div>}
            </div> :
            profile.role === "workshopOwner" ? <div className="space-y-3">
              <div className="flex items-end justify-between"><div><h2 className="text-sm font-extrabold">معرض أعمال الورشة</h2><p className="mt-1 text-[11px] text-muted-foreground">نماذج من التصنيع والتجهيز.</p></div>
                <button type="button" onClick={() => { setGalleryOpen((open) => !open); setGalleryError(""); }} data-testid="button-profile-add-gallery-work" className="rounded-xl bg-foreground px-3 py-2 text-[11px] font-bold text-background">أضف عملاً</button></div>
              {galleryOpen ? <form className="space-y-2 rounded-2xl border border-border bg-card p-4" data-testid="form-profile-gallery" onSubmit={(event) => {
                event.preventDefault();
                if (!galleryTitle.trim() || !galleryCategory.trim() || !galleryFile) return;
                if (!galleryFile.type.startsWith("image/") || galleryFile.size > 5_000_000) {
                  setGalleryError("اختر صورة لا يتجاوز حجمها 5 ميغابايت.");
                  return;
                }
                void (async () => {
                  setGalleryError("");
                  try {
                    const { uploadURL, objectPath } = await upload.mutateAsync({ data: { name: galleryFile.name, size: galleryFile.size, contentType: galleryFile.type } });
                    const response = await fetch(uploadURL, { method: "PUT", headers: { "Content-Type": galleryFile.type }, body: galleryFile });
                    if (!response.ok) throw new Error("upload failed");
                    const next = [{ id: `work-${Date.now()}`, title: galleryTitle.trim(), category: galleryCategory.trim(), image: objectPath }, ...gallery];
                    localStorage.setItem(galleryKey, JSON.stringify(next));
                    setGallery(next);
                    setGalleryTitle("");
                    setGalleryCategory("");
                    setGalleryFile(null);
                    setGalleryOpen(false);
                  } catch {
                    setGalleryError("تعذر حفظ العمل. حاول مجدداً.");
                  }
                })();
              }}>
                <input value={galleryTitle} onChange={(event) => setGalleryTitle(event.target.value)} required maxLength={100} placeholder="اسم العمل" data-testid="input-profile-gallery-title" className="h-11 w-full rounded-xl border border-border bg-background px-3 text-xs" />
                <input value={galleryCategory} onChange={(event) => setGalleryCategory(event.target.value)} required maxLength={80} placeholder="الفئة" data-testid="input-profile-gallery-category" className="h-11 w-full rounded-xl border border-border bg-background px-3 text-xs" />
                <input type="file" accept="image/*" required data-testid="input-profile-gallery-image" onChange={(event) => setGalleryFile(event.currentTarget.files?.[0] ?? null)} className="block w-full text-xs file:me-3 file:rounded-lg file:border-0 file:bg-surface file:px-3 file:py-2" />
                {galleryError ? <p role="alert" className="text-xs text-destructive">{galleryError}</p> : null}
                <button type="submit" disabled={upload.isPending} data-testid="button-save-profile-gallery-work" className="w-full rounded-xl bg-primary py-3 text-xs font-bold text-primary-foreground disabled:opacity-50">{upload.isPending ? "جارٍ الرفع…" : "حفظ في المعرض"}</button>
              </form> : null}
              <div className="grid grid-cols-2 gap-3">{gallery.map((work) => <article key={work.id} data-testid={`card-profile-gallery-${work.id}`} className="overflow-hidden rounded-2xl border border-border bg-card">
                <img src={profileImageUrl(work.image)} alt={work.title} className="aspect-square w-full object-cover" />
                <div className="p-3"><p className="text-xs font-bold">{work.title}</p><p className="mt-1 text-[10px] text-muted-foreground">{work.category}</p></div>
              </article>)}</div>
            </div> :
            profile.role === "showroom" ? <div className="rounded-2xl border border-border bg-card p-4"><h2 className="text-sm font-extrabold">مجموعة المعرض</h2><p className="mt-2 text-xs text-muted-foreground">{profile.profileDetails?.showroomCategories?.join("، ") || "تواصل مع المعرض لمعرفة القطع المتاحة."}</p></div> :
            <div className="rounded-2xl border border-border bg-card p-4"><p className="text-sm font-extrabold">{profile.role === "worker" ? "ملف الأعمال" : "الأعمال والخدمات"}</p><p className="mt-2 text-xs text-muted-foreground">{profile.specialties?.join(" · ") || "تواصل مباشرة لمعرفة الأعمال المتاحة."}</p>
              {profile.role === "worker" ? <Link to="/artisan/work" data-testid="link-profile-work-market" className="mt-3 inline-flex items-center gap-2 rounded-xl bg-foreground px-4 py-3 text-xs font-bold text-background"><BriefcaseBusiness className="size-4" />أعمالي وسوق العمل</Link> : null}</div>}
        </section> : null}
        {tab === "tools" ? <ToolsPanel profile={profile} state={state} /> : null}
        {tab === "relationships" ? <section className="space-y-3" data-testid="section-profile-relationships">
          {profile.role === "worker" ? <div className="grid grid-cols-2 gap-2"><Link to="/artisan/connections" data-testid="link-profile-connections" className="flex min-h-14 items-center gap-2 rounded-2xl border border-border bg-card px-3 text-xs font-bold"><UsersRound className="size-4 text-primary" />علاقاتي</Link><Link to="/artisan/specialty" data-testid="link-profile-specialties" className="flex min-h-14 items-center gap-2 rounded-2xl border border-border bg-card px-3 text-xs font-bold"><PackageCheck className="size-4 text-primary" />تخصصاتي</Link></div> : null}
          {relations.length ? relations.map((relation, index) => <article key={relation.profile?.id ?? relation.workshop?.id ?? index} className="flex items-center gap-3 rounded-2xl border border-border bg-card p-3">
            {relation.profile?.avatarUrl ? <img src={profileImageUrl(relation.profile.avatarUrl)} alt="" className="size-11 rounded-xl object-cover" /> : <span className="flex size-11 items-center justify-center rounded-xl bg-primary/10"><Building2 className="size-5 text-primary" /></span>}
            <div className="min-w-0"><p className="truncate text-xs font-bold">{relation.profile?.name ?? relation.workshop?.name ?? "ورشة مرتبطة"}</p><p className="mt-1 text-[10px] text-muted-foreground">{relation.profile?.city ?? "علاقة مهنية"}</p></div>
          </article>) : <div className="rounded-2xl border border-dashed border-border bg-card p-7 text-center"><UsersRound className="mx-auto size-6 text-muted-foreground" /><p className="mt-2 text-xs font-bold">لا توجد علاقات مهنية ظاهرة بعد.</p></div>}
          {(state.linkedWorkshops ?? []).map((workshop) => <article key={workshop.id} className="rounded-2xl border border-border bg-card p-3"><p className="text-xs font-bold">{workshop.name}</p></article>)}
        </section> : null}
        {own && !publicView ? <section className="space-y-2 border-t border-border pt-4">
          <div className="rounded-2xl border border-border bg-card p-4"><p className="mb-3 text-xs font-extrabold">لغة التطبيق</p><LanguageSelector /></div>
          <Link to="/onboarding" search={{ changeProfession: true }} data-testid="link-switch-profession" className="flex min-h-12 items-center gap-3 rounded-2xl border border-border bg-card px-4 text-xs font-bold"><UsersRound className="size-4 text-primary" />تغيير المهنة</Link>
          <Link to="/settings" data-testid="link-profile-settings" className="flex min-h-12 items-center gap-3 rounded-2xl border border-border bg-card px-4 text-xs font-bold"><Settings className="size-4 text-primary" />الإعدادات</Link>
          {profile.role === "supplier" ? <Link to="/suppliers/$supplierId" params={{ supplierId: profile.id }} data-testid="link-own-supplier-profile" className="flex min-h-12 items-center gap-3 rounded-2xl border border-border bg-card px-4 text-xs font-bold"><Store className="size-4 text-primary" />الملف التجاري</Link> : null}
          <button type="button" onClick={() => void navigate({ to: "/" })} data-testid="button-profile-home" className="flex min-h-12 w-full items-center gap-3 rounded-2xl border border-border bg-card px-4 text-start text-xs font-bold"><ArrowRight className="size-4 text-primary" />العودة للرئيسية</button>
          <button type="button" onClick={() => void signOut({ redirectUrl: "/onboarding" }).then(clearProfession)} data-testid="button-profile-logout" className="flex min-h-12 w-full items-center gap-3 rounded-2xl border border-border bg-card px-4 text-start text-xs font-bold text-destructive"><LogOut className="size-4" />تسجيل الخروج</button>
        </section> : null}
      </main>
      <QworxBottomNav active="profile" />
    </div>
  );
}

