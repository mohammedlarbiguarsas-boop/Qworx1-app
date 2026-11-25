import { createFileRoute } from "@tanstack/react-router";

import { TransportBooking } from "@/components/TransportBooking";

export const Route = createFileRoute("/transporter/request")({
  validateSearch: (
    search: Record<string, unknown>,
  ): { transporterCode?: string; transporterId?: string } => ({
    ...(typeof search["transporterCode"] === "string"
      ? { transporterCode: search["transporterCode"] }
      : {}),
    ...(typeof search["transporterId"] === "string"
      ? { transporterId: search["transporterId"] }
      : {}),
  }),
  head: () => ({ meta: [{ title: "طلب ناقل — Qworx" }] }),
  component: TransportRequestPage,
});

function TransportRequestPage() {
  const { transporterCode, transporterId } = Route.useSearch();
  return (
    <main dir="rtl" className="min-h-[100dvh] bg-background px-4 pb-10 pt-5">
      <div className="mx-auto max-w-xl">
        <header className="mb-5 rounded-[28px] bg-primary p-5 text-primary-foreground">
          <p className="text-[10px] font-bold text-primary-foreground/70">خدمات النقل</p>
          <h1 className="mt-1 text-2xl font-extrabold">اطلب ناقلاً</h1>
          <p className="mt-2 text-xs leading-5 text-primary-foreground/75">
            أرسل رحلة للسوق أو اسندها مباشرة إلى ناقل تعرفه.
          </p>
        </header>
        <section className="rounded-3xl border border-border bg-card p-4 sm:p-6">
          <TransportBooking
            {...(transporterCode ? { initialCode: transporterCode } : {})}
            {...(transporterId ? { initialTransporterId: transporterId } : {})}
          />
        </section>
      </div>
    </main>
  );
}
