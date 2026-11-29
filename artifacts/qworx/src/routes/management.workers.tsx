import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, ChevronDown, ClipboardList, UserRound, Wallet } from "lucide-react";
import { useState } from "react";

import { useI18n } from "@/lib/i18n";
import { useQworxState } from "@/lib/qworx";

export const Route = createFileRoute("/management/workers")({ component: WorkerAccounts });

function WorkerAccounts() {
  const { dir } = useI18n();
  const { state, isLoading, isError, refetch, action } = useQworxState();
  const [selectedWorker, setSelectedWorker] = useState<string | null>(null);
  const [settlementMessage, setSettlementMessage] = useState("");
  const workers = (state?.relations ?? []).flatMap((item) => (item.profile ? [item.profile] : []));
  const entries = (state?.payroll ?? []).filter((task) => task.workerId === selectedWorker);
  const total = entries.reduce((sum, entry) => sum + entry.payDzd, 0);
  const formatMoney = (amount: number) => `${new Intl.NumberFormat("fr-DZ").format(amount)} دج`;
  const settleWeek = async () => {
    if (!selectedWorker || total <= 0) return;
    if (
      !window.confirm(
        `تأكيد تصفية حساب هذا الأسبوع بمبلغ ${formatMoney(total)}؟ سيُحفظ كسجل مدفوع دون حذف الأعمال.`,
      )
    )
      return;
    try {
      const response = await action.mutateAsync({
        data: { action: "settlePayroll", data: { workerId: selectedWorker } },
      });
      const count = Number(response.result?.["settledCount"] ?? 0);
      setSettlementMessage(`تمت تصفية ${count} قطعة. حُفظت تفاصيلها كسجل مدفوع.`);
    } catch {
      setSettlementMessage("تعذر تصفية الحساب. تحقق من الاتصال ثم حاول مجدداً.");
    }
  };

  return (
    <main dir={dir} className="mx-auto min-h-screen max-w-md bg-background px-5 pb-12 pt-10">
      <Link
        to="/management"
        className="inline-flex items-center gap-2 text-sm font-semibold text-muted-foreground"
      >
        <ArrowRight className="size-4 rtl:rotate-180" /> لوحة الإدارة
      </Link>
      <h1 className="mt-6 text-2xl font-extrabold text-foreground">إدارة العمال والمحاسبة</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        حساب أسبوعي من السبت إلى الخميس، يتحدث عند تسجيل الإنجاز.
      </p>
      <Link
        to="/management/orders"
        className="mt-4 flex items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4 text-sm font-bold text-foreground"
      >
        <span className="inline-flex items-center gap-3">
          <span className="flex size-9 items-center justify-center rounded-xl bg-surface">
            <ClipboardList className="size-4" />
          </span>
          طلبات وسوق عمل الورشة
        </span>
        <ArrowRight className="size-4 text-muted-foreground rtl:rotate-180" />
      </Link>
      <section className="mt-6 space-y-2">
        {isLoading ? (
          <div className="h-16 animate-pulse rounded-2xl bg-card" />
        ) : isError ? (
          <div className="rounded-2xl bg-card p-5 text-center">
            <p className="text-sm font-semibold">تعذر تحميل قائمة العمال.</p>
            <button
              type="button"
              onClick={() => void refetch()}
              className="mt-3 rounded-lg border border-border px-4 py-2 text-xs font-bold"
            >
              إعادة المحاولة
            </button>
          </div>
        ) : workers.length ? (
          workers.map((worker) => (
            <button
              key={worker.id}
              type="button"
              onClick={() => setSelectedWorker(selectedWorker === worker.id ? null : worker.id)}
              aria-expanded={selectedWorker === worker.id}
              className="flex w-full items-center gap-3 rounded-2xl bg-card p-4 text-start shadow-sm"
            >
              <span className="flex size-10 items-center justify-center rounded-full bg-surface">
                <UserRound className="size-5 text-secondary-foreground" />
              </span>
              <span className="flex-1 font-bold text-foreground">{worker.name}</span>
              <ChevronDown
                className={`size-4 transition-transform ${selectedWorker === worker.id ? "rotate-180" : ""}`}
              />
            </button>
          ))
        ) : (
          <p className="rounded-2xl bg-card p-5 text-center text-sm text-muted-foreground">
            ستظهر العمالة بعد انضمام عامل عبر QR.
          </p>
        )}
      </section>
      {selectedWorker && (
        <section className="mt-5 overflow-hidden rounded-2xl bg-card shadow-sm">
          <header className="flex items-center gap-3 border-b border-border p-4">
            <Wallet className="size-5 text-primary" />
            <div>
              <h2 className="font-bold">
                حساب {workers.find((worker) => worker.id === selectedWorker)?.name}
              </h2>
              <p className="text-xs text-muted-foreground">الأسبوع الحالي · السبت إلى الخميس</p>
            </div>
          </header>
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-surface text-muted-foreground">
                <tr>
                  <th className="px-3 py-3">اليوم</th>
                  <th className="px-3 py-3">القطعة المنجزة</th>
                  <th className="px-3 py-3">الأجر</th>
                </tr>
              </thead>
              <tbody>
                {entries.length ? (
                  entries.map((task) => (
                    <tr key={task.id} className="border-t border-border">
                      <td className="whitespace-nowrap px-3 py-3">
                        {task.completedAt
                          ? new Intl.DateTimeFormat("ar-DZ-u-nu-latn", {
                              weekday: "long",
                              timeZone: "Africa/Algiers",
                            }).format(new Date(task.completedAt))
                          : "—"}
                      </td>
                      <td className="px-3 py-3 font-semibold">{task.title}</td>
                      <td className="whitespace-nowrap px-3 py-3">{formatMoney(task.payDzd)}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={3} className="px-3 py-6 text-center text-muted-foreground">
                      لا توجد قطع منجزة هذا الأسبوع.
                    </td>
                  </tr>
                )}
              </tbody>
              <tfoot className="border-t border-border bg-surface">
                <tr>
                  <th colSpan={2} className="px-3 py-3 font-bold">
                    المجموع المستحق
                  </th>
                  <th className="whitespace-nowrap px-3 py-3 font-extrabold">
                    {formatMoney(total)}
                  </th>
                </tr>
              </tfoot>
            </table>
          </div>
          <div className="p-4">
            <button
              type="button"
              onClick={() => void settleWeek()}
              disabled={action.isPending || total <= 0}
              className="w-full rounded-xl bg-emerald-700 px-4 py-3 text-sm font-extrabold text-white disabled:opacity-40"
            >
              {action.isPending ? "جارٍ التصفية…" : "تصفية حساب الأسبوع"}
            </button>
            {settlementMessage && (
              <p role="status" className="mt-2 text-center text-xs text-muted-foreground">
                {settlementMessage}
              </p>
            )}
          </div>
        </section>
      )}
    </main>
  );
}
