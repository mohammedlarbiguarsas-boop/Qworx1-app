import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight, Check, ChevronDown, UserRound, Wallet } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { orders } from "@/lib/orders";
import { useI18n } from "@/lib/i18n";
import { useProfession } from "@/lib/profession";

type LedgerEntry = { orderId: string; worker: string; sofa: string; day: string; amount: number };
const ledgerKey = "qworx.management.week-ledger.v1";
const weekDays = ["السبت", "الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس"];

function initialLedger(): LedgerEntry[] {
  return orders
    .filter((order) => order.stage === "ready")
    .map((order, index) => {
      const amount = Number(order.deposit.split("/").at(-1)?.replace(/[^\d]/g, "")) || 0;
      return {
        orderId: order.id,
        worker: order.worker,
        sofa: order.sofa,
        day: weekDays[index % weekDays.length],
        amount,
      };
    });
}

function readLedger(): LedgerEntry[] {
  try {
    const saved = localStorage.getItem(ledgerKey);
    return saved === null ? initialLedger() : (JSON.parse(saved) as LedgerEntry[]);
  } catch {
    return initialLedger();
  }
}

export const Route = createFileRoute("/management/workers")({ component: WorkerAccounts });

function WorkerAccounts() {
  const { dir } = useI18n();
  const { profession, ready } = useProfession();
  const navigate = useNavigate();
  const [selectedWorker, setSelectedWorker] = useState<string | null>(null);
  const [ledger, setLedger] = useState<LedgerEntry[]>([]);
  const workers = useMemo(() => [...new Set(orders.map((order) => order.worker))], []);

  useEffect(() => {
    if (ready && profession !== "workshopOwner") navigate({ to: "/profile" });
  }, [navigate, profession, ready]);
  useEffect(() => setLedger(readLedger()), []);
  useEffect(() => {
    try {
      localStorage.setItem(ledgerKey, JSON.stringify(ledger));
    } catch {
      /* Keep the current account in memory. */
    }
  }, [ledger]);

  if (!ready || profession !== "workshopOwner") return null;

  const entries = ledger.filter((entry) => entry.worker === selectedWorker);
  const total = entries.reduce((sum, entry) => sum + entry.amount, 0);
  const formatMoney = (amount: number) => `${new Intl.NumberFormat("fr-DZ").format(amount)} دج`;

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
        اختر عاملاً لعرض حسابه من السبت إلى الخميس.
      </p>
      <section className="mt-6 space-y-2">
        {workers.map((worker) => (
          <button
            key={worker}
            type="button"
            onClick={() => setSelectedWorker(selectedWorker === worker ? null : worker)}
            aria-expanded={selectedWorker === worker}
            className="flex w-full items-center gap-3 rounded-2xl bg-card p-4 text-start shadow-sm"
          >
            <span className="flex size-10 items-center justify-center rounded-full bg-surface">
              <UserRound className="size-5 text-secondary-foreground" />
            </span>
            <span className="flex-1 font-bold text-foreground">{worker}</span>
            <ChevronDown
              className={`size-4 text-muted-foreground transition-transform ${selectedWorker === worker ? "rotate-180" : ""}`}
            />
          </button>
        ))}
      </section>
      {selectedWorker && (
        <section className="mt-5 overflow-hidden rounded-2xl bg-card shadow-sm">
          <header className="flex items-center gap-3 border-b border-border p-4">
            <Wallet className="size-5 text-primary" />
            <div>
              <h2 className="font-bold text-foreground">حساب {selectedWorker}</h2>
              <p className="text-xs text-muted-foreground">الأسبوع الحالي · السبت إلى الخميس</p>
            </div>
          </header>
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-surface text-muted-foreground">
                <tr>
                  <th className="px-3 py-3">اليوم</th>
                  <th className="px-3 py-3">الصالون المنجز</th>
                  <th className="px-3 py-3">السعر</th>
                </tr>
              </thead>
              <tbody>
                {entries.length ? (
                  entries.map((entry) => (
                    <tr key={entry.orderId} className="border-t border-border">
                      <td className="whitespace-nowrap px-3 py-3">{entry.day}</td>
                      <td className="px-3 py-3 font-semibold text-foreground">{entry.sofa}</td>
                      <td className="whitespace-nowrap px-3 py-3">{formatMoney(entry.amount)}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={3} className="px-3 py-6 text-center text-muted-foreground">
                      لا توجد صالونات منجزة هذا الأسبوع.
                    </td>
                  </tr>
                )}
              </tbody>
              <tfoot className="border-t border-border bg-surface">
                <tr>
                  <th colSpan={2} className="px-3 py-3 font-bold">
                    المجموع المستحق
                  </th>
                  <th className="whitespace-nowrap px-3 py-3 font-extrabold text-foreground">
                    {formatMoney(total)}
                  </th>
                </tr>
              </tfoot>
            </table>
          </div>
          <button
            type="button"
            disabled={!entries.length}
            onClick={() =>
              setLedger((current) => current.filter((entry) => entry.worker !== selectedWorker))
            }
            className="m-4 flex w-[calc(100%-2rem)] items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-3 text-sm font-bold text-white disabled:opacity-40"
          >
            <Check className="size-4" /> تصفية حساب الأسبوع 💵
          </button>
        </section>
      )}
    </main>
  );
}
