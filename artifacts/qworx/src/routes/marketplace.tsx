import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";

import { QworxBottomNav } from "@/components/QworxBottomNav";
import { FeedQuickFilters, ProfessionalFeed, type FeedFilter } from "@/components/ProfessionalFeed";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/marketplace")({
  head: () => ({
    meta: [
      { title: "Marketplace — Qworx" },
      { name: "description", content: "Browse professional posts and offers from the Qworx community." },
    ],
  }),
  component: MarketplacePage,
});

function MarketplacePage() {
  const { dir, t } = useI18n();
  const [feedFilter, setFeedFilter] = useState<FeedFilter>("all");

  return (
    <div dir={dir} className="min-h-screen bg-background">
      <main className="mx-auto max-w-md px-5 pb-28">
        <header className="sticky top-14 z-10 -mx-5 border-b border-border bg-background px-5 pb-3 pt-8">
          <h1 className="text-2xl font-extrabold text-foreground">{t("nav.marketplace")}</h1>
          <p className="mt-1 text-[13px] text-muted-foreground">{t("feed.title")}</p>
          <div className="mt-3">
            <FeedQuickFilters value={feedFilter} onChange={setFeedFilter} />
          </div>
        </header>
        <section aria-label={t("nav.marketplace")} className="pt-4">
          <ProfessionalFeed hideTitle feedFilter={feedFilter} />
        </section>
      </main>
      <QworxBottomNav active="marketplace" />
    </div>
  );
}
