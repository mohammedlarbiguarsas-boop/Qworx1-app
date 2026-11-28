import { createFileRoute, useNavigate } from "@tanstack/react-router";

import { LanguageSelector, ScreenHeader } from "@/components/LanguageSelector";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/settings")({
  head: () => ({
    meta: [
      { title: "Settings & Language — Qworx Workshop" },
      {
        name: "description",
        content:
          "Qworx settings: quickly change the app language between Arabic, French and English with instant RTL support.",
      },
      { property: "og:title", content: "Settings & Language — Qworx Workshop" },
      {
        property: "og:description",
        content: "Quickly change the Qworx app language with instant RTL support for Arabic.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SettingsScreen,
});

function SettingsScreen() {
  const { t } = useI18n();
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-background pb-16">
      <div className="mx-auto max-w-md">
        <ScreenHeader title={t("settings.title")} backTo="/profile" />

        <main className="space-y-6 px-6">
          <section className="space-y-3">
            <h2 className="px-1 text-[13px] font-bold uppercase tracking-wide text-muted-foreground">
              {t("settings.quickLanguage")}
            </h2>
            <LanguageSelector />
          </section>

          <section className="rounded-2xl border border-border bg-card p-4">
            <h2 className="text-sm font-bold text-foreground">الدور مرتبط بهذا الحساب</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
              لا يمكن تحويل الحساب إلى مهنة أخرى. للمتابعة بحساب مختلف، اختر حساباً آخر من قائمة الحسابات.
            </p>
            <button
              type="button"
              data-testid="button-open-account-switcher"
              onClick={() => void navigate({ to: "/account-switcher" })}
              className="mt-3 min-h-10 rounded-xl border border-border px-4 text-sm font-bold text-foreground"
            >
              اختيار حساب آخر
            </button>
          </section>
        </main>
      </div>
    </div>
  );
}
