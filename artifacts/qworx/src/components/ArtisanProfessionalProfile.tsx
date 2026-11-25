import { Link } from "@tanstack/react-router";
import {
  Building2,
  BriefcaseBusiness,
  MapPin,
  MessageCircle,
  PackageCheck,
  UsersRound,
} from "lucide-react";
import { useEffect, useState } from "react";

import { ArtisanWorkPortfolio } from "@/components/ArtisanWorkPortfolio";
import { FeedComposer } from "@/components/ProfessionalFeed";
import { ProfileEditor, profileImageUrl } from "@/components/ProfileEditor";
import { ProfileTabs, type ProfileTabKey } from "@/components/ProfessionalProfileParts";
import { ConnectedPostCard } from "@/components/QworxPostCard";
import { QworxBottomNav } from "@/components/QworxBottomNav";
import { useI18n } from "@/lib/i18n";
import { useQworxState, type QworxProfile, type QworxState } from "@/lib/qworx";

export function ArtisanProfessionalProfile({
  profile,
  profileState,
  own,
  publicView,
}: {
  profile: QworxProfile;
  profileState?: QworxState;
  own: boolean;
  publicView: boolean;
}) {
  const { dir } = useI18n();
  const { state, action } = useQworxState();
  const [tab, setTab] = useState<ProfileTabKey>("works");
  const [available, setAvailable] = useState(
    (profile.profileDetails?.availability ?? "available") === "available",
  );
  const [availabilityError, setAvailabilityError] = useState("");
  const canEdit = own && !publicView;
  const primarySpecialty = profile.specialties?.[0] || "حرفي أثاث";
  const specialties = profile.specialties ?? [];

  useEffect(() => {
    setAvailable((profile.profileDetails?.availability ?? "available") === "available");
  }, [profile.profileDetails?.availability]);

  const updateAvailability = async () => {
    if (!canEdit || action.isPending) return;
    const previous = available;
    const next = !previous;
    setAvailable(next);
    setAvailabilityError("");
    try {
      await action.mutateAsync({
        data: {
          action: "editProfile",
          data: {
            name: profile.name,
            bio: profile.bio,
            city: profile.city,
            phone: profile.phone,
            avatarUrl: profile.avatarUrl,
            coverUrl: profile.coverUrl,
            specialties,
            socialLinks: profile.socialLinks ?? {},
            profileDetails: { availability: next ? "available" : "busy" },
          },
        },
      });
    } catch {
      setAvailable(previous);
      setAvailabilityError("تعذر تحديث حالة التوفر. حاول مجدداً.");
    }
  };

  const workshops = [
    ...(profileState?.linkedWorkshops ?? []),
    ...(profileState?.relations ?? []).flatMap((relation) =>
      relation.workshop
        ? [
            {
              ...relation.workshop,
              publicCode: null,
              city: relation.workshop.city ?? relation.profile?.city ?? "",
            },
          ]
        : [],
    ),
  ].filter((workshop, index, all) => all.findIndex((item) => item.id === workshop.id) === index);

  return (
    <div dir={dir} className="min-h-[100dvh] bg-background pb-24">
      <main className="mx-auto max-w-2xl space-y-4 px-4 pb-8 pt-3 sm:px-6">
        <section
          className="overflow-hidden rounded-3xl border border-border bg-card"
          data-testid="section-artisan-profile-summary"
        >
          <div className="h-24 bg-gradient-to-l from-[#ead5be] via-[#f5e8da] to-[#d7c4ae] sm:h-32" />
          <div className="px-4 pb-4">
            <div className="-mt-10 flex items-end justify-between gap-3">
              {profile.avatarUrl ? (
                <img
                  src={profileImageUrl(profile.avatarUrl)}
                  alt={profile.name}
                  data-testid="img-artisan-profile-avatar"
                  className="size-20 rounded-full border-4 border-card bg-surface object-cover"
                />
              ) : (
                <span
                  data-testid="img-artisan-profile-avatar"
                  className="flex size-20 items-center justify-center rounded-full border-4 border-card bg-primary/10 text-2xl font-extrabold text-primary"
                >
                  {profile.name.slice(0, 1)}
                </span>
              )}
              {canEdit ? (
                <ProfileEditor triggerClassName="mt-0 w-auto px-3 py-2.5 text-xs" />
              ) : null}
            </div>

            <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <h1
                  className="truncate text-xl font-extrabold tracking-tight"
                  data-testid="text-artisan-profile-name"
                >
                  {profile.name}
                </h1>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="size-3.5" />
                    {profile.city || "الولاية غير محددة"}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <PackageCheck className="size-3.5" />
                    {primarySpecialty}
                  </span>
                  {profile.profileDetails?.experienceYears ? (
                    <span>{profile.profileDetails.experienceYears} سنوات خبرة</span>
                  ) : null}
                </div>
              </div>
              {canEdit ? (
                <button
                  type="button"
                  role="switch"
                  aria-checked={available}
                  aria-label={available ? "متاح للعمل الآن" : "مشغول حالياً"}
                  disabled={action.isPending}
                  onClick={() => void updateAvailability()}
                  data-testid="switch-artisan-availability"
                  className={`inline-flex min-h-10 shrink-0 items-center gap-2 rounded-full px-3 text-[11px] font-bold transition-colors disabled:opacity-60 ${
                    available ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"
                  }`}
                >
                  <span
                    className={`relative h-5 w-9 rounded-full transition-colors ${available ? "bg-emerald-600" : "bg-amber-600"}`}
                  >
                    <span
                      className={`absolute top-0.5 size-4 rounded-full bg-white shadow transition-all ${available ? "start-0.5" : "start-[18px]"}`}
                    />
                  </span>
                  {available ? "متاح للعمل الآن" : "مشغول حالياً"}
                </button>
              ) : (
                <span
                  data-testid="status-artisan-availability"
                  className={`rounded-full px-3 py-2 text-[11px] font-bold ${
                    available ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"
                  }`}
                >
                  {available ? "متاح للعمل الآن" : "مشغول حالياً"}
                </span>
              )}
            </div>
            {profile.bio ? (
              <p className="mt-3 text-sm leading-6 text-secondary-foreground">{profile.bio}</p>
            ) : null}
            {availabilityError ? (
              <p role="alert" className="mt-2 text-xs text-destructive">
                {availabilityError}
              </p>
            ) : null}
          </div>
        </section>

        <ProfileTabs active={tab} onChange={setTab} role="worker" />

        {tab === "works" ? (
          <section data-testid="section-artisan-profile-works">
            {canEdit ? (
              <ArtisanWorkPortfolio />
            ) : (
              <div className="space-y-3">
                {profile.profileDetails?.publicWorks?.length ? (
                  <div className="grid grid-cols-2 gap-3">
                    {profile.profileDetails.publicWorks.map((work) => (
                      <article
                        key={work.id}
                        className="overflow-hidden rounded-2xl border border-border bg-card"
                      >
                        <img
                          src={profileImageUrl(work.mediaUrl)}
                          alt={work.title}
                          className="aspect-square w-full object-cover"
                        />
                        <div className="p-3">
                          <p className="truncate text-xs font-bold">{work.title}</p>
                          <p className="mt-1 text-[10px] text-muted-foreground">{work.category}</p>
                        </div>
                      </article>
                    ))}
                  </div>
                ) : (
                  <EmptyProfilePanel
                    icon={BriefcaseBusiness}
                    text="لا توجد أعمال معروضة في هذا الملف بعد."
                  />
                )}
              </div>
            )}
          </section>
        ) : null}

        {tab === "posts" ? (
          <section className="space-y-4" data-testid="section-artisan-profile-posts">
            {canEdit ? <FeedComposer /> : null}
            {profileState?.posts?.filter((post) => post.workerId === profile.id).length ? (
              profileState.posts
                .filter((post) => post.workerId === profile.id)
                .map((post) => <ConnectedPostCard key={post.id} post={post} />)
            ) : (
              <EmptyProfilePanel icon={UsersRound} text="لا توجد منشورات مهنية بعد." />
            )}
          </section>
        ) : null}

        {tab === "relationships" ? (
          <section className="space-y-3" data-testid="section-artisan-profile-workshops">
            {publicView && !own ? (
              <Link
                to="/messages"
                search={{ profileId: profile.id }}
                data-testid="link-public-artisan-contact"
                className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-foreground px-4 text-xs font-bold text-background"
              >
                <MessageCircle className="size-4" />
                طلب تواصل
              </Link>
            ) : null}
            {profileState?.reviews?.length ? (
              <section
                className="space-y-2 rounded-2xl border border-border bg-card p-4"
                data-testid="section-artisan-profile-reviews"
              >
                <h2 className="text-sm font-extrabold">التقييمات والآراء</h2>
                {profileState.reviews.map((review) => (
                  <article key={review.id} className="rounded-xl bg-surface p-3">
                    <p className="text-xs font-bold">التقييم: {review.rating} من 5</p>
                    {review.comment ? (
                      <p className="mt-1 text-xs leading-5 text-secondary-foreground">
                        {review.comment}
                      </p>
                    ) : null}
                  </article>
                ))}
              </section>
            ) : publicView ? (
              <div
                className="rounded-2xl border border-dashed border-border bg-card px-4 py-5 text-center"
                data-testid="empty-artisan-profile-reviews"
              >
                <p className="text-xs font-semibold text-muted-foreground">
                  لا توجد تقييمات منشورة لهذا الحساب بعد.
                </p>
              </div>
            ) : null}
            {workshops.length ? (
              workshops.map((workshop) => (
                <article
                  key={workshop.id}
                  className="flex items-center gap-3 rounded-2xl border border-border bg-card p-4"
                >
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10">
                    <Building2 className="size-5 text-primary" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold">{workshop.name}</p>
                    <p className="mt-1 text-[10px] text-muted-foreground">
                      {workshop.city || "ورشة مرتبطة"} · حالة الارتباط: نشط
                    </p>
                  </div>
                  {!publicView ? (
                    <Link
                      to="/workshop-market"
                      data-testid={`link-artisan-workshop-market-${workshop.id}`}
                      className="shrink-0 rounded-xl bg-primary px-3 py-2 text-[10px] font-bold text-primary-foreground"
                    >
                      سوق العمل
                    </Link>
                  ) : null}
                </article>
              ))
            ) : (
              <div className="space-y-3">
                <EmptyProfilePanel icon={Building2} text="لا توجد ورش مرتبطة بهذا الحساب حالياً." />
                {canEdit ? (
                  <Link
                    to="/artisan/join"
                    className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-xs font-bold text-primary-foreground"
                  >
                    ربط ورشة عبر QR
                  </Link>
                ) : null}
              </div>
            )}
          </section>
        ) : null}

        {tab === "tools" ? (
          <section
            className="rounded-2xl border border-border bg-card p-4"
            data-testid="section-artisan-profile-skills"
          >
            <h2 className="text-sm font-extrabold">التخصص الرئيسي</h2>
            <span className="mt-3 inline-flex rounded-full bg-primary/10 px-3 py-2 text-xs font-bold text-primary">
              {primarySpecialty}
            </span>
            <h3 className="mt-5 text-xs font-extrabold">المهارات والتخصصات الفرعية</h3>
            {specialties.length ? (
              <div className="mt-3 flex flex-wrap gap-2">
                {specialties.map((specialty) => (
                  <span
                    key={specialty}
                    className="rounded-full border border-border bg-background px-3 py-2 text-[11px] font-semibold"
                  >
                    {specialty}
                  </span>
                ))}
              </div>
            ) : (
              <p className="mt-2 text-xs text-muted-foreground">
                أضف تخصصاتك من تعديل الملف الشخصي.
              </p>
            )}
            {canEdit ? (
              <Link
                to="/artisan/specialty"
                className="mt-4 inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-border px-3 text-xs font-bold"
              >
                <PackageCheck className="size-4" />
                تعديل التخصصات
              </Link>
            ) : null}
          </section>
        ) : null}
      </main>
      <QworxBottomNav
        active="profile"
        homeTo="/artisan"
        marketplaceTo="/workshop-market"
        profileTo="/artisan/profile"
      />
    </div>
  );
}

function EmptyProfilePanel({ icon: Icon, text }: { icon: typeof BriefcaseBusiness; text: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-border bg-card px-5 py-8 text-center">
      <Icon className="mx-auto size-6 text-muted-foreground" />
      <p className="mt-2 text-xs font-semibold text-muted-foreground">{text}</p>
    </div>
  );
}
