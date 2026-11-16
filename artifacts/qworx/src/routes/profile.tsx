import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Settings, UserCog } from "lucide-react";
import { useEffect } from "react";

import { LanguageSelector, ScreenHeader } from "@/components/LanguageSelector";
import { useI18n } from "@/lib/i18n";
import { professions, useProfession } from "@/lib/profession";

export const Route = createFileRoute("/profile")({
  head: () => ({
    meta: [
      { title: "Profile & Language — Qworx Workshop" },
      {
        name: "description",
        content:
          "Manage your Qworx workshop profile and switch the app language between Arabic, French and English.",
      },
      { property: "og:title", content: "Profile & Language — Qworx Workshop" },
      {
        property: "og:description",
        content: "Switch the Qworx interface between Arabic, French and English at any time.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ProfileScreen,
});

function ProfileScreen() {
  const { t, dir } = useI18n();
  const { profession } = useProfession();
  const navigate = useNavigate();
  const current = professions.find((p) => p.id === profession);
  useEffect(() => {
    if (profession === "worker") navigate({ to: "/artisan/profile" });
  }, [navigate, profession]);

  if (profession !== "workshopOwner") {
    return (
      <div className="min-h-screen bg-background pb-16">
        <div className="mx-auto max-w-md">
          <ScreenHeader title={t("profile.title")} backTo="/" />
          <main className="space-y-6 px-6">
            <section className="rounded-3xl border border-border bg-card p-5 shadow-sm">
              <p className="text-[17px] font-bold text-foreground">{t("workshop.name")}</p>
              <p className="mt-1 text-[13px] text-muted-foreground">
                {current ? `${current.emoji} ${t(current.titleKey)}` : t("profile.account")}
              </p>
            </section>
            <section className="space-y-3">
              <h2 className="px-1 text-[13px] font-bold uppercase tracking-wide text-muted-foreground">
                {t("profile.language")}
              </h2>
              <LanguageSelector />
            </section>
            <Link to="/onboarding" className="flex items-center gap-3 rounded-3xl border border-border bg-card px-5 py-4 shadow-sm">
              <UserCog className="size-[18px] text-muted-foreground" />
              <span className="text-[15px] font-semibold text-foreground">{t("profession.change")}</span>
            </Link>
            <Link to="/settings" className="flex items-center gap-3 rounded-3xl border border-border bg-card px-5 py-4 shadow-sm">
              <Settings className="size-[18px] text-muted-foreground" />
              <span className="text-[15px] font-semibold text-foreground">{t("profile.settings")}</span>
            </Link>
          </main>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pb-16">
      <div className="mx-auto max-w-md">
        <header className="flex items-center justify-between px-6 pb-4 pt-8">
          <div className="flex items-center gap-3">
            <Link to="/" aria-label={t("common.back")} className="flex size-9 items-center justify-center rounded-full border border-border text-foreground">
              <span className="text-lg leading-none">{dir === "rtl" ? "→" : "←"}</span>
            </Link>
            <h1 className="text-2xl font-extrabold tracking-tight text-foreground">{t("profile.title")}</h1>
          </div>
          <Link to="/settings" aria-label={t("profile.settings")} title={t("profile.settings")} className="flex size-10 items-center justify-center rounded-full border border-border text-foreground">
            <Settings className="size-[18px]" />
          </Link>
        </header>

        <main className="space-y-6 px-6">
          <section className="rounded-3xl border border-border bg-card p-5 shadow-sm">
            <p className="text-[17px] font-bold text-foreground">{t("workshop.name")}</p>
            <p className="mt-1 text-[13px] text-muted-foreground">
              {current ? `${current.emoji} ${t(current.titleKey)}` : t("profile.account")}
            </p>
          </section>
        </main>
      </div>
    </div>
  );
}
