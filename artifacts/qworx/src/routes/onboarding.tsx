import { createFileRoute, useNavigate } from "@tanstack/react-router";

import { ProfessionCards } from "@/components/ProfessionCards";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/onboarding")({
  head: () => ({
    meta: [
      { title: "Choose Your Profession — Qworx" },
      {
        name: "description",
        content:
          "Pick your profession — workshop, sewing, wood, metal, supplier, worker, transporter or showroom — to personalize your Qworx feed, search and notifications.",
      },
      { property: "og:title", content: "Choose Your Profession — Qworx" },
      {
        property: "og:description",
        content: "Select the profile that best describes your work to personalize Qworx.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: OnboardingScreen,
});

function OnboardingScreen() {
  const { t, dir } = useI18n();
  const navigate = useNavigate();

  return (
    <div dir={dir} className="min-h-screen bg-background">
      <main className="mx-auto max-w-md px-5 pb-16 pt-14">
        <h1 className="text-[28px] font-extrabold leading-tight tracking-tight text-foreground">
          {t("onboarding.title")}
        </h1>
        <p className="mt-2 text-[14px] leading-relaxed text-muted-foreground">
          {t("onboarding.subtitle")}
        </p>

        <div className="mt-8">
          <ProfessionCards
            onSelect={(profession) => {
              if (profession === "worker") navigate({ to: "/artisan/specialty" });
              else if (profession === "supplier") navigate({ to: "/suppliers/$supplierId", params: { supplierId: "messaoud" } });
              else navigate({ to: "/" });
            }}
          />
        </div>
      </main>
    </div>
  );
}
