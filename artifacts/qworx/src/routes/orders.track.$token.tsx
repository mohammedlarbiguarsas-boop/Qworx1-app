import { createFileRoute } from "@tanstack/react-router";
import { Check, CircleHelp, Clock3, Sofa } from "lucide-react";
import {
  getGetWorkshopOrderTrackingQueryKey,
  useGetWorkshopOrderTracking,
} from "@workspace/api-client-react";

import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/orders/track/$token")({
  head: () => ({
    meta: [
      { title: "متابعة طلبية الورشة — Qworx" },
      { name: "description", content: "تابع حالة الإنتاج والمبالغ المسجلة لطلبية الورشة." },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: PublicOrderTracking,
});

const labels: Record<string, string> = {
  available: "بانتظار بدء العمل",
  reserved: "تم حجز الطلبية",
  inProgress: "قيد التنفيذ في الورشة",
  completed: "اكتمل العمل",
};
const money = (value: string | number) =>
  new Intl.NumberFormat("ar-DZ-u-nu-latn", { maximumFractionDigits: 2 }).format(Number(value) || 0);
const date = (value: string) =>
  new Intl.DateTimeFormat("ar-DZ-u-nu-latn", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Africa/Algiers",
  }).format(new Date(value));

function PublicOrderTracking() {
  const { token } = Route.useParams();
  const { dir } = useI18n();
  const query = useGetWorkshopOrderTracking(token, {
    query: { enabled: Boolean(token), queryKey: getGetWorkshopOrderTrackingQueryKey(token) },
  });
  const order = query.data;
  const history = [...(order?.events ?? [])].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
  );
  const current = order?.status ?? "";

  return (
    <main dir={dir} className="min-h-[100dvh] bg-background px-4 py-8 sm:py-12">
      <div className="mx-auto max-w-lg">
        <header className="rounded-[1.75rem] bg-primary px-6 py-7 text-primary-foreground">
          <p className="text-xs font-semibold tracking-wide text-primary-foreground/70">
            Qworx · متابعة الطلبية
          </p>
          <h1 className="mt-2 text-2xl font-extrabold">تقدّم العمل في الورشة</h1>
          <p className="mt-2 text-sm leading-6 text-primary-foreground/75">
            تحديثات مباشرة حول المواصفات والإنجاز.
          </p>
        </header>
        {query.isLoading ? (
          <section className="mt-5 space-y-3" aria-label="جارٍ تحميل حالة الطلبية">
            <div className="h-36 animate-pulse rounded-2xl bg-muted" />
            <div className="h-48 animate-pulse rounded-2xl bg-muted" />
          </section>
        ) : query.isError || !order ? (
          <section
            className="mt-5 rounded-2xl border border-border bg-card p-6 text-center"
            role="alert"
            data-testid="status-track-error"
          >
            <CircleHelp className="mx-auto size-8 text-muted-foreground" />
            <h2 className="mt-3 text-base font-extrabold">تعذر العثور على الطلبية</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              قد يكون الرابط غير صحيح أو لم يعد متاحاً.
            </p>
            <button
              type="button"
              onClick={() => void query.refetch()}
              className="mt-4 rounded-xl border border-border px-4 py-2.5 text-xs font-bold"
              data-testid="button-retry-track"
            >
              إعادة المحاولة
            </button>
          </section>
        ) : (
          <>
            <section
              className="mt-5 rounded-2xl border border-border bg-card p-5 shadow-sm"
              data-testid="card-tracking-summary"
            >
              <div className="flex items-start gap-3">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                  <Sofa className="size-5" />
                </span>
                <div className="min-w-0">
                  <h2 className="text-lg font-extrabold">{order.modelName || "طلبية ورشة"}</h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {order.shape || "الشكل غير محدد"}
                  </p>
                </div>
              </div>
              <dl className="mt-5 grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-surface p-3">
                  <dt className="text-[11px] text-muted-foreground">الأبعاد</dt>
                  <dd className="mt-1 text-sm font-bold">{order.dimensions || "غير محددة"}</dd>
                </div>
                <div className="rounded-xl bg-surface p-3">
                  <dt className="text-[11px] text-muted-foreground">الكمية</dt>
                  <dd className="mt-1 text-sm font-bold">
                    {money(order.quantity)} {order.productUnit}
                  </dd>
                </div>
                <div className="rounded-xl bg-surface p-3">
                  <dt className="text-[11px] text-muted-foreground">الإجمالي</dt>
                  <dd className="mt-1 text-sm font-bold">{money(order.totalAmount)} دج</dd>
                </div>
                <div className="rounded-xl bg-surface p-3">
                  <dt className="text-[11px] text-muted-foreground">العربون</dt>
                  <dd className="mt-1 text-sm font-bold">{money(order.depositAmount)} دج</dd>
                </div>
                <div className="col-span-2 flex items-center justify-between rounded-xl bg-primary/5 px-3 py-3">
                  <dt className="text-xs font-semibold text-muted-foreground">المتبقي</dt>
                  <dd className="text-base font-extrabold">{money(order.remainingAmount)} دج</dd>
                </div>
              </dl>
            </section>
            <section
              className="mt-5 rounded-2xl border border-border bg-card p-5"
              data-testid="section-tracking-history"
            >
              <div className="flex items-center gap-2">
                <Clock3 className="size-4 text-primary" />
                <h2 className="text-sm font-extrabold">حالة الطلبية</h2>
              </div>
              <p
                className="mt-3 rounded-xl bg-primary/5 px-3 py-3 text-sm font-bold text-primary"
                data-testid="text-tracking-status"
              >
                {labels[current] || current}
              </p>
              <h3 className="mt-5 text-xs font-bold text-muted-foreground">سجل التقدم</h3>
              {history.length ? (
                <ol className="mt-4 space-y-0">
                  {history.map((event, index) => (
                    <li key={`${event.createdAt}-${index}`} className="flex gap-3">
                      <div className="flex flex-col items-center">
                        <span
                          className={`flex size-7 items-center justify-center rounded-full ${index === history.length - 1 ? "bg-primary text-primary-foreground" : "bg-surface text-muted-foreground"}`}
                        >
                          {index === history.length - 1 ? (
                            <Check className="size-4" />
                          ) : (
                            <span className="size-1.5 rounded-full bg-current" />
                          )}
                        </span>
                        {index < history.length - 1 && (
                          <span className="w-px flex-1 bg-border" style={{ minHeight: "1.3rem" }} />
                        )}
                      </div>
                      <div className="pb-4">
                        <p className="text-sm font-bold">{labels[event.status] || event.status}</p>
                        <p className="mt-1 text-[11px] text-muted-foreground">
                          {date(event.createdAt)}
                        </p>
                      </div>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="mt-3 text-xs text-muted-foreground">لم تُسجل تحديثات بعد.</p>
              )}
            </section>
          </>
        )}
        <footer className="mt-6 text-center text-[11px] text-muted-foreground">
          هذه الصفحة تعرض حالة الإنتاج ومعلومات الطلبية فقط.
        </footer>
      </div>
    </main>
  );
}
