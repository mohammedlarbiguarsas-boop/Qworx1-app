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
  const { t } = useI18n();
  const { profession } = useProfession();
  const navigate = useNavigate();
  const current = professions.find((p) => p.id === profession);
  useEffect(() => {
    if (profession === "worker") navigate({ to: "/artisan/profile" });
  }, [navigate, profession]);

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

          <Link
            to="/onboarding"
            className="flex items-center gap-3 rounded-3xl border border-border bg-card px-5 py-4 shadow-sm"
          >
            <UserCog className="size-[18px] text-muted-foreground" />
            <span className="text-[15px] font-semibold text-foreground">
              {t("profession.change")}
            </span>
          </Link>

          <Link
            to="/settings"
            className="flex items-center gap-3 rounded-3xl border border-border bg-card px-5 py-4 shadow-sm"
          >
            <Settings className="size-[18px] text-muted-foreground" />
            <span className="text-[15px] font-semibold text-foreground">
              {t("profile.settings")}
            </span>
          </Link>
        </main>
      </div>
    </div>
  );
}
