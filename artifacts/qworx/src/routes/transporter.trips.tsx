import { createFileRoute } from "@tanstack/react-router";

import { TransportTrips } from "@/components/TransportTrips";
import { QworxBottomNav } from "@/components/QworxBottomNav";
import { useQworxState } from "@/lib/qworx";

export const Route = createFileRoute("/transporter/trips")({
  validateSearch: (search: Record<string, unknown>): { view?: "ledger" } =>
    search["view"] === "ledger" ? { view: "ledger" } : {},
  head: () => ({ meta: [{ title: "سوق الرحلات — Qworx" }] }),
  component: TransportTripsPage,
});

function TransportTripsPage() {
  const { state, isLoading } = useQworxState();
  const { view } = Route.useSearch();
  return (
    <div dir="rtl" className="min-h-[100dvh] bg-background pb-24">
      <main className="mx-auto max-w-2xl space-y-4 px-4 pb-8 pt-4 sm:px-6">
        <header>
          {view === "ledger" ? null : (
            <p className="text-xs text-muted-foreground">
              رحلاتك النشطة والطلبات اليومية والأسبوعية في شاشة واحدة.
            </p>
          )}
        </header>
        {isLoading && !state ? (
          <div className="space-y-3">
            <div className="h-28 animate-pulse rounded-3xl bg-surface" />
            <div className="h-40 animate-pulse rounded-3xl bg-surface" />
          </div>
        ) : (
          <TransportTrips {...(view === "ledger" ? { initialTab: "ledger" as const } : {})} />
        )}
      </main>
      <QworxBottomNav active={view === "ledger" ? "ledger" : "marketplace"} />
    </div>
  );
}
