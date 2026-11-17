import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  Bell,
  Search,
  Home,
  Heart,
  User,
  ChevronRight,
  Flame,
  TriangleAlert,
} from "lucide-react";

import { FeedQuickFilters, ProfessionalFeed, type FeedFilter } from "@/components/ProfessionalFeed";
import { useI18n, type TranslationKey } from "@/lib/i18n";
import { useProfession } from "@/lib/profession";
import { useQworxNotifications } from "@/lib/qworx";
import { useQworxState } from "@/lib/qworx";
import { orders, stageColor, stageKey, type Order, type Urgency } from "@/lib/orders";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Qworx — Morning Overview for Your Workshop" },
      {
        name: "description",
        content:
          "Qworx shows a furniture workshop owner which orders need attention, which are urgent and where production stands — in one calm screen.",
      },
      { property: "og:title", content: "Qworx — Morning Overview for Your Workshop" },
      {
        property: "og:description",
        content: "See urgent orders, current production stages and delivery days at a glance.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HomeScreen,
});

function UrgencyBadge({ urgency }: { urgency: Urgency }) {
  const { t } = useI18n();
  if (!urgency) return null;
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-urgent px-2 py-[3px] text-[11px] font-semibold text-urgent-foreground">
      {urgency === "urgent" ? <Flame className="size-3" /> : <TriangleAlert className="size-3" />}
      {t(urgency === "urgent" ? "badge.urgent" : "badge.tomorrow")}
    </span>
  );
}

function OrderCard({ order }: { order: Order }) {
  const { t } = useI18n();
  const remaining =
    order.daysLeft === 0
      ? t("days.today")
      : order.daysLeft === 1
        ? t("days.leftOne")
        : t("days.left", { count: order.daysLeft });

  return (
    <Link
      to="/orders/$orderId"
      params={{ orderId: order.id }}
      className="block rounded-2xl bg-card px-4 py-3 transition-transform duration-200 ease-out active:scale-[0.99]"
      style={{ boxShadow: "var(--shadow-soft)" }}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <p className="truncate text-[15px] font-bold text-foreground">{order.sofa}</p>
            <UrgencyBadge urgency={order.urgency} />
          </div>
          <div className="mt-1 flex items-center gap-3 text-[12.5px] text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <span className={`size-1.5 rounded-full ${stageColor[order.stage]}`} />
              {t(stageKey[order.stage])}
            </span>
            <span>{t(order.dayKey)}</span>
            {order.daysLeft <= 7 && <span className="font-semibold text-foreground">{remaining}</span>}
          </div>
        </div>
        <ChevronRight className="size-4 shrink-0 text-muted-foreground rtl:rotate-180" />
      </div>
    </Link>
  );
}

function HomeScreen() {
  const { t, dir, formatDate } = useI18n();
  const { profession, ready: professionReady } = useProfession();
  const navigate = useNavigate();
  const [feedFilter, setFeedFilter] = useState<FeedFilter>("all");
  const { notifications } = useQworxNotifications();
  const unreadNotifications = notifications.filter((item) => !item.readAt).length;

  // Returning artisans can choose their account again from the existing selector.
  useEffect(() => {
    if (professionReady && !profession) navigate({ to: "/onboarding" });
    if (professionReady && profession === "worker") navigate({ to: "/onboarding" });
  }, [professionReady, profession, navigate]);

  return (
    profession === "supplier" ? <SupplierHomeFeedScreen /> :
    <div dir={dir} className="min-h-screen bg-background">
      <main className="mx-auto max-w-md px-5 pb-32">
        <header className="sticky top-0 z-30 -mx-5 border-b border-border bg-background px-5 pb-2 pt-10 shadow-sm">
          <h1 className="text-[26px] font-extrabold text-foreground">Qworx</h1>
          <p className="mt-0.5 text-[13px] font-medium text-muted-foreground">{formatDate(new Date())}</p>
          <FeedQuickFilters value={feedFilter} onChange={setFeedFilter} />
        </header>

        <section className="mt-9">
          <div className="flex items-baseline justify-between">
            <h2 className="text-[17px] font-bold text-foreground">{t("home.orders")}</h2>
            <button type="button" className="text-[13px] font-semibold text-muted-foreground">
              {t("home.viewAll")}
            </button>
          </div>
          <div className="mt-4 space-y-2.5">
            {orders.map((order) => (
              <OrderCard key={order.id} order={order} />
            ))}
          </div>
        </section>

        <button
          type="button"
          className="mt-8 flex w-full items-center justify-between gap-3 rounded-2xl bg-foreground px-5 py-4 text-start text-[14px] font-bold text-background shadow-sm transition-transform active:scale-[0.99]"
        >
          <span>{t("home.publishRequest")}</span>
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-background/15">
            <Search className="size-4" />
          </span>
        </button>

        <ProfessionalFeed hideTitle feedFilter={feedFilter} />
      </main>

      <nav className="fixed inset-x-0 bottom-0 border-t border-border bg-card/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-md items-center justify-between px-8 pb-6 pt-3">
          {[
            { icon: Home, key: "nav.home" as TranslationKey, active: true, to: undefined },
            { icon: Heart, key: "nav.favorites" as TranslationKey, active: false, to: undefined },
            {
              icon: Bell,
              key: "nav.notifications" as TranslationKey,
              active: false,
              to: "/notifications" as const,
            },
            { icon: User, key: "nav.profile" as TranslationKey, active: false, to: "/profile" },
          ].map(({ icon: Icon, key, active, to }) => {
            const className = `flex flex-col items-center gap-1 ${
              active ? "text-foreground" : "text-muted-foreground"
            }`;
            const inner = (
              <>
                <span className="relative">
                  <Icon className="size-[19px]" />
                  {key === "nav.notifications" && unreadNotifications > 0 && (
                    <span className="absolute -end-2 -top-2 flex min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[9px] font-bold leading-4 text-white">
                      {unreadNotifications > 99 ? "99+" : unreadNotifications}
                    </span>
                  )}
                </span>
                <span className="text-[10px] font-semibold">{t(key)}</span>
              </>
            );
            return to ? (
              <Link key={key} to={to} aria-label={t(key)} className={className}>
                {inner}
              </Link>
            ) : (
              <button key={key} type="button" aria-label={t(key)} className={className}>
                {inner}
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

function SupplierHomeFeedScreen() {
  const { dir, t } = useI18n();
  const [feedFilter, setFeedFilter] = useState<FeedFilter>("all");
  const { state } = useQworxState();
  return (
    <div dir={dir} className="min-h-screen bg-background">
      <main className="mx-auto max-w-md px-5 pb-28">
        <header className="sticky top-0 z-30 -mx-5 border-b border-border bg-background px-5 pb-2 pt-10 shadow-sm">
          <h1 className="text-[24px] font-extrabold text-foreground">Qworx</h1>
          <p className="mt-0.5 text-[13px] text-muted-foreground">{t("feed.title")}</p>
          <FeedQuickFilters value={feedFilter} onChange={setFeedFilter} />
        </header>
        <ProfessionalFeed hideTitle feedFilter={feedFilter} />
      </main>
      <nav className="fixed inset-x-0 bottom-0 border-t border-border bg-card/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-md items-center justify-between px-8 pb-6 pt-3">
          <Link to="/" aria-label={t("nav.home")} className="flex flex-col items-center gap-1 text-foreground">
            <Home className="size-[19px]" />
            <span className="text-[10px] font-semibold">{t("nav.home")}</span>
          </Link>
          <Link to="/suppliers/favorites" aria-label={t("supplier.savedSuppliers")} className="flex flex-col items-center gap-1 text-muted-foreground">
            <Heart className="size-[19px]" />
            <span className="text-[10px] font-semibold">{t("nav.favorites")}</span>
          </Link>
          <Link to="/suppliers/$supplierId" params={{ supplierId: state?.profile?.role === "supplier" ? state.profile.id : "messaoud" }} aria-label={t("nav.profile")} className="flex flex-col items-center gap-1 text-muted-foreground">
            <User className="size-[19px]" />
            <span className="text-[10px] font-semibold">{t("nav.profile")}</span>
          </Link>
        </div>
      </nav>
    </div>
  );
}
