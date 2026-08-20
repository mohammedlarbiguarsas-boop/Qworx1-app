import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { Bell, Search, Home, Heart, Hammer, User, ChevronRight, Flame, TriangleAlert } from "lucide-react";

import { ProfessionalFeed } from "@/components/ProfessionalFeed";
import { readSpecialties } from "@/lib/artisan";
import { useI18n, type TranslationKey } from "@/lib/i18n";
import { searchSuggestions, useProfession } from "@/lib/profession";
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

const defaultQuickSearch: TranslationKey[] = [
  "search.fabric",
  "search.foam",
  "search.legs",
  "search.boucle",
  "search.tools",
];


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

  // First launch after sign up: pick a profession before using the app.
  useEffect(() => {
    if (professionReady && !profession) navigate({ to: "/onboarding" });
    if (professionReady && profession === "worker") {
      navigate({ to: readSpecialties().length ? "/artisan" : "/artisan/specialty" });
    }
  }, [professionReady, profession, navigate]);

  const quickSearch = profession ? searchSuggestions[profession] : defaultQuickSearch;

  const counts = {
    total: orders.length,
    ready: orders.filter((o) => o.stage === "ready").length,
    upholstery: orders.filter((o) => o.stage === "upholstery").length,
    carcass: orders.filter((o) => o.stage === "carcass").length,
  };

  const chips = [
    t("chips.orders", { count: counts.total }),
    t("chips.ready", { count: counts.ready }),
    t("chips.upholstery", { count: counts.upholstery }),
    t("chips.carcass", { count: counts.carcass }),
  ];

  return (
    <div dir={dir} className="min-h-screen bg-background">
      <main className="mx-auto max-w-md px-5 pt-14 pb-32">
        <header className="flex items-start justify-between">
          <div>
            <h1 className="text-[26px] font-extrabold text-foreground">{t("workshop.name")}</h1>
            <p className="mt-1 text-[13px] font-medium text-muted-foreground">
              {formatDate(new Date())}
            </p>
          </div>
          <button
            type="button"
            aria-label={t("nav.notifications")}
            className="relative flex size-11 shrink-0 items-center justify-center rounded-full bg-card"
            style={{ boxShadow: "var(--shadow-soft)" }}
          >
            <Bell className="size-[18px] text-foreground" />
            <span className="absolute right-3 top-3 size-1.5 rounded-full bg-destructive" />
          </button>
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

        <section className="mt-10">
          <h2 className="text-[17px] font-bold text-foreground">{t("home.today")}</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {chips.map((chip) => (
              <span
                key={chip}
                className="rounded-full bg-surface px-3.5 py-2 text-[12.5px] font-semibold text-secondary-foreground"
              >
                {chip}
              </span>
            ))}
          </div>
        </section>

        <section className="mt-10">
          <div
            className="flex items-center gap-3 rounded-full bg-card px-5 py-4"
            style={{ boxShadow: "var(--shadow-soft)" }}
          >
            <Search className="size-[18px] shrink-0 text-muted-foreground" />
            <input
              type="search"
              placeholder={t("home.searchPlaceholder")}
              className="w-full bg-transparent text-[14px] text-foreground outline-none placeholder:text-muted-foreground"
            />
          </div>
          <p className="mt-5 text-[12.5px] font-semibold text-muted-foreground">
            {t("home.quickSearch")}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {quickSearch.map((key) => (
              <span
                key={key}
                className="rounded-full border border-border px-3.5 py-2 text-[12.5px] font-medium text-secondary-foreground"
              >
                {t(key)}
              </span>
            ))}
          </div>
        </section>

        <ProfessionalFeed />

      </main>

      <nav className="fixed inset-x-0 bottom-0 border-t border-border bg-card/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-md items-center justify-between px-8 pb-6 pt-3">
          {[
            { icon: Home, key: "nav.home" as TranslationKey, active: true, to: undefined },
            { icon: Heart, key: "nav.favorites" as TranslationKey, active: false, to: undefined },
            { icon: Hammer, key: "nav.operations" as TranslationKey, active: false, to: undefined },
            {
              icon: Bell,
              key: "nav.notifications" as TranslationKey,
              active: false,
              to: undefined,
            },
            { icon: User, key: "nav.profile" as TranslationKey, active: false, to: "/profile" },
          ].map(({ icon: Icon, key, active, to }) => {
            const className = `flex flex-col items-center gap-1 ${
              active ? "text-foreground" : "text-muted-foreground"
            }`;
            const inner = (
              <>
                <Icon className="size-[19px]" />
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
