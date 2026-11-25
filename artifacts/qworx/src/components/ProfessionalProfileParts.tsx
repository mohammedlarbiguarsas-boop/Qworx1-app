/* eslint-disable react-refresh/only-export-components */
import { Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BriefcaseBusiness,
  Building2,
  Boxes,
  ExternalLink,
  Image as ImageIcon,
  MapPin,
  MessageCircle,
  PackageCheck,
  Phone,
  Store,
  Truck,
  UsersRound,
  Wrench,
} from "lucide-react";

import { ProfileEditor, ProfileImageQuickEdit, profileImageUrl } from "@/components/ProfileEditor";
import type { QworxProfile, QworxState } from "@/lib/qworx";

export type ProfileTabKey = "posts" | "works" | "tools" | "relationships";

export const roleLabels: Record<string, string> = {
  workshopOwner: "صاحب ورشة",
  supplier: "مورد",
  worker: "حرفي",
  sewing: "ورشة خياطة",
  transporter: "ناقل",
  showroom: "معرض أثاث",
};

export function ProfileTabs({
  active,
  onChange,
  role,
  publicView = false,
}: {
  active: ProfileTabKey;
  onChange: (tab: ProfileTabKey) => void;
  role: string;
  publicView?: boolean;
}) {
  const roleTabs: Array<{ key: ProfileTabKey; label: string; icon: typeof ImageIcon }> =
    role === "worker"
      ? [
          { key: "works", label: "أعمالي", icon: ImageIcon },
          { key: "posts", label: "منشوراتي", icon: MessageCircle },
          { key: "relationships", label: "الورش المرتبطة", icon: UsersRound },
          { key: "tools", label: "المهارات والتخصص", icon: Wrench },
        ]
      : [
          { key: "posts", label: "المنشورات", icon: MessageCircle },
          {
            key: "works",
            label: role === "supplier" ? "الكتالوج" : role === "showroom" ? "المجموعة" : "الأعمال",
            icon: ImageIcon,
          },
          { key: "tools", label: "الأدوات", icon: Wrench },
          { key: "relationships", label: "العلاقات", icon: UsersRound },
        ];
  const tabs =
    publicView && role !== "worker" ? roleTabs.filter((item) => item.key !== "tools") : roleTabs;
  return (
    <div
      className="sticky top-0 z-10 -mx-4 border-y border-border bg-background/95 px-4 backdrop-blur"
      data-testid="profile-tabs"
    >
      <div className="flex gap-1 overflow-x-auto">
        {tabs.map(({ key, label, icon: Icon }) => (
          <button
            type="button"
            key={key}
            onClick={() => onChange(key)}
            aria-pressed={active === key}
            data-testid={`button-profile-tab-${key}`}
            className={`flex min-h-12 shrink-0 items-center gap-2 border-b-2 px-3 text-xs font-bold transition-colors ${active === key ? "border-primary text-foreground" : "border-transparent text-muted-foreground"}`}
          >
            <Icon className="size-4" />
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function ProfileHero({
  profile,
  editable,
  backTo,
}: {
  profile: QworxProfile;
  editable: boolean;
  backTo?: "/";
}) {
  const role = roleLabels[profile.role] ?? "محترف";
  const avatar = profileImageUrl(profile.avatarUrl);
  const cover = profileImageUrl(profile.coverUrl);
  return (
    <header className="overflow-hidden rounded-b-[28px] border-b border-border bg-card sm:rounded-[28px] sm:border">
      <div className="relative h-36 bg-surface sm:h-48">
        {cover ? (
          <img
            src={cover}
            alt=""
            className="size-full object-cover"
            data-testid="img-profile-cover"
          />
        ) : null}
        <div className="absolute inset-0 bg-gradient-to-t from-foreground/35 to-transparent" />
        {backTo ? (
          <Link
            to={backTo}
            aria-label="العودة إلى الرئيسية"
            data-testid="link-profile-home"
            className="absolute start-3 top-3 flex size-10 items-center justify-center rounded-full bg-background/90"
          >
            <ArrowRight className="size-4 rtl:rotate-180" />
          </Link>
        ) : null}
        {editable ? (
          <div className="absolute end-3 top-3">
            <ProfileEditor triggerStyle="icon" />
          </div>
        ) : null}
        {editable ? (
          <div className="absolute end-3 bottom-3">
            <ProfileImageQuickEdit kind="cover" />
          </div>
        ) : null}
      </div>
      <div className="px-4 pb-5">
        <div className="relative -mt-12 mx-auto w-fit">
          {avatar ? (
            <img
              src={avatar}
              alt={profile.name}
              className="size-24 rounded-full border-4 border-card bg-surface object-cover shadow-md"
              data-testid="img-profile-avatar"
            />
          ) : (
            <span
              className="flex size-24 items-center justify-center rounded-full border-4 border-card bg-primary/10 text-3xl font-extrabold text-primary"
              data-testid="img-profile-avatar"
            >
              {profile.name.slice(0, 1)}
            </span>
          )}
          {editable ? (
            <div className="absolute bottom-0 end-0">
              <ProfileImageQuickEdit kind="avatar" />
            </div>
          ) : null}
        </div>
        <div className="mt-3 text-center">
          <p className="text-[10px] font-extrabold uppercase tracking-[.16em] text-primary">
            {role}
          </p>
          <h1
            className="mt-1 truncate text-xl font-extrabold tracking-tight"
            data-testid="text-profile-name"
          >
            {profile.storeName || profile.name}
          </h1>
          {profile.bio ? (
            <p
              className="mx-auto mt-2 max-w-xl text-sm leading-6 text-secondary-foreground"
              data-testid="text-profile-bio"
            >
              {profile.bio}
            </p>
          ) : null}
          <div className="mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs text-muted-foreground">
            {profile.city ? (
              <span className="inline-flex items-center gap-1.5" data-testid="text-profile-city">
                <MapPin className="size-3.5" />
                {profile.city}
              </span>
            ) : null}
            {profile.phone ? (
              <a
                href={`tel:${profile.phone.replace(/\s/g, "")}`}
                className="inline-flex items-center gap-1.5 font-bold text-foreground"
                data-testid="link-profile-phone"
              >
                <Phone className="size-3.5" />
                {profile.phone}
              </a>
            ) : null}
          </div>
          {profile.specialties?.length ? (
            <div className="mt-3 flex flex-wrap justify-center gap-1.5">
              {profile.specialties.map((skill) => (
                <span
                  key={skill}
                  className="rounded-full bg-surface px-3 py-1.5 text-[10px] font-bold text-secondary-foreground"
                >
                  {skill}
                </span>
              ))}
            </div>
          ) : null}
          {profile.profileDetails?.availability || profile.profileDetails?.experienceYears ? (
            <div className="mt-3 flex flex-wrap justify-center gap-2">
              {profile.profileDetails.availability ? (
                <span
                  data-testid="status-profile-availability"
                  className="rounded-full bg-primary/10 px-3 py-1.5 text-[10px] font-bold text-primary"
                >
                  {profile.profileDetails.availability === "available"
                    ? profile.role === "transporter"
                      ? "متاح للنقل الآن"
                      : "متاح للعمل"
                    : profile.profileDetails.availability === "busy"
                      ? profile.role === "transporter"
                        ? "ممتلئ أو في رحلة حالياً"
                        : "مشغول حالياً"
                      : "غير متاح"}
                </span>
              ) : null}
              {profile.profileDetails.experienceYears ? (
                <span
                  data-testid="text-profile-experience"
                  className="rounded-full bg-surface px-3 py-1.5 text-[10px] font-bold text-secondary-foreground"
                >
                  {profile.profileDetails.experienceYears} سنوات خبرة
                </span>
              ) : null}
            </div>
          ) : null}
          {profile.socialLinks ? (
            <div className="mt-3 flex flex-wrap justify-center gap-2">
              {Object.entries(profile.socialLinks)
                .filter(([, url]) => url)
                .map(([platform, url]) => (
                  <a
                    key={platform}
                    href={url}
                    target="_blank"
                    rel="noreferrer"
                    data-testid={`link-profile-social-${platform}`}
                    className="inline-flex items-center gap-1 rounded-full border border-border px-3 py-1.5 text-[10px] font-bold capitalize"
                  >
                    <ExternalLink className="size-3" />
                    {platform}
                  </a>
                ))}
            </div>
          ) : null}
        </div>
      </div>
    </header>
  );
}

export function ToolsPanel({ profile, state }: { profile: QworxProfile; state: QworxState }) {
  const links: Array<{ label: string; to: string; icon: typeof Wrench; id: string }> = [];
  if (profile.role === "workshopOwner") {
    links.push({
      label: "إدارة الورشة",
      to: "/management",
      icon: Wrench,
      id: "link-manage-workshop",
    });
    links.push({
      label: "الموردون المحفوظون",
      to: "/suppliers/favorites",
      icon: Bookmark,
      id: "link-saved-suppliers",
    });
  }
  if (profile.role === "supplier") {
    links.push({
      label: "إدارة المتجر والكتالوج",
      to: "/suppliers/$supplierId",
      icon: Store,
      id: "link-manage-supplier-store",
    });
  }
  if (profile.role === "worker") {
    links.push({
      label: "سوق العمل والفرص",
      to: "/artisan/opportunities",
      icon: BriefcaseBusiness,
      id: "link-artisan-opportunities",
    });
    links.push({ label: "أعمالي", to: "/artisan/work", icon: ImageIcon, id: "link-artisan-work" });
    links.push({
      label: "التخصصات",
      to: "/artisan/specialty",
      icon: PackageCheck,
      id: "link-artisan-specialties",
    });
  }
  if (profile.role === "sewing") {
    links.push({
      label: "سوق الأعمال والمواد",
      to: "/marketplace",
      icon: Boxes,
      id: "link-specialist-market",
    });
    links.push({
      label: "التواصل مع الورش والشركاء",
      to: "/messages",
      icon: MessageCircle,
      id: "link-specialist-messages",
    });
  }
  if (profile.role === "transporter") {
    links.push({
      label: "استكشاف طلبات النقل",
      to: "/search",
      icon: Truck,
      id: "link-transporter-search",
    });
    links.push({
      label: "رسائل العملاء والورش",
      to: "/messages",
      icon: MessageCircle,
      id: "link-transporter-messages",
    });
  }
  if (profile.role === "showroom") {
    links.push({
      label: "طلبات الشراء والتواصل",
      to: "/messages",
      icon: MessageCircle,
      id: "link-showroom-orders",
    });
    links.push({
      label: "معرض المنتجات للزبائن",
      to: "/workshop-gallery",
      icon: Store,
      id: "link-showroom-public-gallery",
    });
  }
  const details = profile.profileDetails;
  return (
    <section className="space-y-3" data-testid="section-profile-tools">
      {profile.role === "supplier"
        ? links.map(({ label, icon: Icon, id }) => (
            <Link
              key={id}
              to="/suppliers/$supplierId/manage"
              params={{ supplierId: profile.id }}
              search={{ tab: undefined }}
              data-testid={id}
              className="flex min-h-14 items-center gap-3 rounded-2xl bg-primary px-4 font-bold text-primary-foreground"
            >
              <Icon className="size-4" />
              {label}
              <ArrowLeft className="ms-auto size-4 rtl:rotate-180" />
            </Link>
          ))
        : links.map(({ label, to, icon: Icon, id }) => (
            <Link
              key={id}
              to={to as never}
              data-testid={id}
              className="flex min-h-14 items-center gap-3 rounded-2xl border border-border bg-card px-4 text-sm font-bold"
            >
              <Icon className="size-4 text-primary" />
              {label}
              <ArrowLeft className="ms-auto size-4 rtl:rotate-180" />
            </Link>
          ))}
      {profile.role === "transporter" ? (
        <div
          className="rounded-2xl border border-border bg-card p-4"
          data-testid="section-transporter-details"
        >
          <h2 className="flex items-center gap-2 text-sm font-extrabold">
            <Truck className="size-4 text-primary" />
            معلومات النقل والرحلات
          </h2>
          <dl className="mt-3 grid grid-cols-2 gap-3 text-xs">
            <div>
              <dt className="text-muted-foreground">نوع المركبة</dt>
              <dd className="mt-1 font-bold">{details?.vehicleType || "غير محدد"}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">الحمولة</dt>
              <dd className="mt-1 font-bold">{details?.loadCapacity || "غير محددة"}</dd>
            </div>
            <div className="col-span-2">
              <dt className="text-muted-foreground">المسارات المعتادة</dt>
              <dd className="mt-1 font-bold">
                {details?.regularRoutes?.join("، ") || "تواصل لتحديد المسار"}
              </dd>
            </div>
          </dl>
        </div>
      ) : null}
      {profile.role === "showroom" ? (
        <div
          className="rounded-2xl border border-border bg-card p-4"
          data-testid="section-showroom-tools"
        >
          <h2 className="flex items-center gap-2 text-sm font-extrabold">
            <Building2 className="size-4 text-primary" />
            المعرض والشراء
          </h2>
          <p className="mt-2 text-xs text-muted-foreground">
            {details?.showroomCategories?.join("، ") || "تواصل لمعرفة المجموعة المتاحة"}
          </p>
          {profile.phone ? (
            <a
              href={`tel:${profile.phone.replace(/\s/g, "")}`}
              data-testid="link-contact-showroom"
              className="mt-3 flex items-center justify-center gap-2 rounded-xl bg-foreground py-3 text-xs font-bold text-background"
            >
              <Phone className="size-4" />
              اتصل بالمعرض
            </a>
          ) : null}
        </div>
      ) : null}
      {profile.role === "workshopOwner" && state.workshop ? (
        <div className="rounded-2xl border border-border bg-card p-4">
          <p className="text-xs text-muted-foreground">الورشة المرتبطة</p>
          <p className="mt-1 font-extrabold">{state.workshop.name}</p>
        </div>
      ) : null}
    </section>
  );
}
