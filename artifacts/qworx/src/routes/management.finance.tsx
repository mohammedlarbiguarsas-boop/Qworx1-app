import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  ArrowUpLeft,
  ArrowDownRight,
  CirclePlus,
  Coins,
  HandCoins,
  Landmark,
  LoaderCircle,
  Plus,
  ReceiptText,
  Wallet,
  X,
} from "lucide-react";
import { useState } from "react";
import type { FormEvent } from "react";

import { WesternNumericInput } from "@/components/WesternNumericInput";
import { useI18n } from "@/lib/i18n";
import {
  useQworxState,
  type QworxWorkshopDebt,
  type QworxWorkshopSale,
  type QworxWorkshopMoneyMovement,
} from "@/lib/qworx";

export const Route = createFileRoute("/management/finance")({ component: WorkshopFinance });

type Section = "debts" | "sales" | "cash";
type FormKind = "debt" | "sale" | "movement" | "payment" | null;
type FinanceAction =
  | "createWorkshopDebt"
  | "addWorkshopDebtPayment"
  | "createWorkshopSale"
  | "createWorkshopMoneyMovement";

const today = () => {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Algiers",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const part = (type: string) => parts.find((value) => value.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
};
const amount = (value?: string | number | null) => Number(value ?? 0) || 0;
const money = (value: number | string) =>
  new Intl.NumberFormat("ar-DZ-u-nu-latn", { maximumFractionDigits: 0 }).format(amount(value));
const dateLabel = (value: string) => {
  if (!value) return "—";
  const date = new Date(`${value.slice(0, 10)}T12:00:00.000Z`);
  return Number.isNaN(date.getTime())
    ? "—"
    : new Intl.DateTimeFormat("ar-DZ-u-nu-latn", {
        day: "numeric",
        month: "short",
        year: "numeric",
      }).format(date);
};

function WorkshopFinance() {
  const { dir } = useI18n();
  const { state, action, isLoading, isError, refetch } = useQworxState(undefined, {
    includeFinance: true,
  });
  const [section, setSection] = useState<Section>("debts");
  const [form, setForm] = useState<FormKind>(null);
  const [selectedDebt, setSelectedDebt] = useState<QworxWorkshopDebt | null>(null);
  const [notice, setNotice] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const busy = action.isPending;
  const debts = state?.workshopDebts ?? [];
  const sales = state?.workshopSales ?? [];
  const movements = state?.moneyMovements ?? [];
  const summary = state?.financeSummary;
  const outstandingPayable = summary
    ? amount(summary.outstandingPayable)
    : debts
        .filter((debt) => debt.direction === "payable")
        .reduce((sum, debt) => sum + Math.max(0, amount(debt.amount) - amount(debt.paidAmount)), 0);
  const outstandingReceivable = summary
    ? amount(summary.outstandingReceivable)
    : debts
        .filter((debt) => debt.direction === "receivable")
        .reduce((sum, debt) => sum + Math.max(0, amount(debt.amount) - amount(debt.paidAmount)), 0);

  const runAction = async (
    actionName: FinanceAction,
    data: Record<string, unknown>,
    success: string,
  ) => {
    setNotice(null);
    try {
      await action.mutateAsync({ data: { action: actionName, data } });
      setNotice({ kind: "success", text: success });
      setForm(null);
      setSelectedDebt(null);
      return true;
    } catch {
      setNotice({ kind: "error", text: "تعذر حفظ العملية. تحقق من البيانات وحاول مرة أخرى." });
      return false;
    }
  };

  return (
    <main
      dir={dir}
      className="min-h-[100dvh] bg-[#f4f2ec] px-4 pb-28 pt-5 text-[#202a27] sm:px-7 sm:pt-8"
    >
      <div className="mx-auto max-w-5xl">
        <Link
          to="/management"
          className="inline-flex items-center gap-2 rounded-full px-1 py-2 text-sm font-semibold text-[#66736d] transition hover:text-[#163d35]"
          data-testid="link-management"
        >
          <ArrowRight className="size-4 rtl:rotate-180" /> إدارة الورشة
        </Link>
        <header className="mt-5 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold tracking-[0.16em] text-[#aa6547]">دفتر الورشة</p>
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">المالية</h1>
            <p className="mt-2 text-sm text-[#68736d]">
              كل ما دخل، خرج، وما زال مستحقاً — في مكان واحد.
            </p>
          </div>
          <span className="inline-flex items-center gap-2 rounded-full border border-[#d9ded5] bg-[#fbfaf6] px-3 py-2 text-xs font-bold text-[#52645c]">
            <span className="size-2 rounded-full bg-[#56816e]" /> الدينار الجزائري · DZD
          </span>
        </header>

        {notice && (
          <div
            role={notice.kind === "error" ? "alert" : "status"}
            data-testid={`status-finance-${notice.kind}`}
            className={`mt-5 flex items-center justify-between rounded-xl px-4 py-3 text-sm font-semibold ${notice.kind === "error" ? "bg-[#f9e6e1] text-[#963d2e]" : "bg-[#e2eee6] text-[#315f49]"}`}
          >
            <span>{notice.text}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              aria-label="إغلاق التنبيه"
              className="rounded p-1"
            >
              <X className="size-4" />
            </button>
          </div>
        )}

        <section className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="ملخص الحساب">
          <SummaryTile
            title="الرصيد الحالي"
            value={money(summary?.balance ?? 0)}
            icon={Wallet}
            tone="dark"
            testId="balance-current"
          />
          <SummaryTile
            title="إجمالي المداخيل"
            value={money(summary?.totalIncome ?? 0)}
            icon={ArrowDownRight}
            tone="green"
            testId="income-total"
          />
          <SummaryTile
            title="إجمالي المصاريف"
            value={money(summary?.totalExpenses ?? 0)}
            icon={ArrowUpLeft}
            tone="clay"
            testId="expense-total"
          />
          <SummaryTile
            title="ذمم مفتوحة"
            value={money(outstandingReceivable + outstandingPayable)}
            icon={HandCoins}
            tone="sand"
            caption={`لك ${money(outstandingReceivable)} · عليك ${money(outstandingPayable)}`}
            testId="debt-open-total"
          />
        </section>

        <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-b border-[#d8ddd5]">
          <nav className="-mb-px flex min-w-0 gap-1 overflow-x-auto" aria-label="أقسام المالية">
            <TabButton
              active={section === "debts"}
              onClick={() => {
                setSection("debts");
                setForm(null);
              }}
              icon={HandCoins}
              label="الذمم والديون"
              testId="tab-debts"
            />
            <TabButton
              active={section === "sales"}
              onClick={() => {
                setSection("sales");
                setForm(null);
              }}
              icon={ReceiptText}
              label="سجل المبيعات"
              testId="tab-sales"
            />
            <TabButton
              active={section === "cash"}
              onClick={() => {
                setSection("cash");
                setForm(null);
              }}
              icon={Landmark}
              label="حركة الأموال"
              testId="tab-cash"
            />
          </nav>
          {!form && (
            <button
              type="button"
              data-testid="button-add-finance-record"
              onClick={() =>
                setForm(section === "debts" ? "debt" : section === "sales" ? "sale" : "movement")
              }
              className="mb-2 inline-flex shrink-0 items-center gap-2 rounded-xl bg-[#17483d] px-4 py-2.5 text-sm font-bold text-[#f8f6ef] shadow-sm transition hover:bg-[#103a31] disabled:opacity-60"
            >
              <Plus className="size-4" />{" "}
              {section === "debts" ? "تسجيل دين" : section === "sales" ? "تسجيل بيع" : "تسجيل حركة"}
            </button>
          )}
        </div>

        {form && form !== "payment" && (
          <EntryForm
            kind={form}
            busy={busy}
            onCancel={() => setForm(null)}
            onSubmit={async (data) => {
              const actionName =
                form === "debt"
                  ? "createWorkshopDebt"
                  : form === "sale"
                    ? "createWorkshopSale"
                    : "createWorkshopMoneyMovement";
              const success =
                form === "debt"
                  ? "تم تسجيل الذمة بنجاح."
                  : form === "sale"
                    ? "تم تسجيل البيع وتحديث الرصيد."
                    : "تم تسجيل الحركة وتحديث الرصيد.";
              await runAction(actionName, data, success);
            }}
          />
        )}
        {form === "payment" && selectedDebt && (
          <PaymentForm
            debt={selectedDebt}
            busy={busy}
            onCancel={() => {
              setForm(null);
              setSelectedDebt(null);
            }}
            onSubmit={async (value) => {
              await runAction(
                "addWorkshopDebtPayment",
                { debtId: selectedDebt.id, amount: value },
                "تم تسجيل الدفعة وتحديث الرصيد.",
              );
            }}
          />
        )}

        {isLoading ? (
          <LoadingState />
        ) : isError ? (
          <div className="mt-5 rounded-2xl border border-[#ead5cd] bg-[#fbf2ed] p-6 text-center">
            <p className="font-bold text-[#823f31]">تعذر تحميل الدفتر</p>
            <p className="mt-1 text-sm text-[#785d55]">تحقق من الاتصال ثم أعد المحاولة.</p>
            <button
              type="button"
              onClick={() => refetch()}
              className="mt-4 rounded-lg bg-[#17483d] px-4 py-2 text-sm font-bold text-white"
              data-testid="button-retry-finance"
            >
              إعادة المحاولة
            </button>
          </div>
        ) : (
          <section className="mt-5" aria-live="polite">
            {section === "debts" && (
              <DebtList
                debts={debts}
                onPay={(debt) => {
                  setSelectedDebt(debt);
                  setForm("payment");
                }}
              />
            )}
            {section === "sales" && <SalesList sales={sales} />}
            {section === "cash" && <MovementList movements={movements} />}
          </section>
        )}
        <footer className="mt-8 flex items-center gap-2 border-t border-[#d8ddd5] pt-4 text-xs text-[#77817b]">
          <Coins className="size-4" /> الحسابات تتحدث تلقائياً بعد كل دفعة أو حركة مسجلة.
        </footer>
      </div>
    </main>
  );
}

function SummaryTile({
  title,
  value,
  icon: Icon,
  tone,
  caption,
  testId,
}: {
  title: string;
  value: string;
  icon: typeof Wallet;
  tone: string;
  caption?: string;
  testId: string;
}) {
  const palettes: Record<string, string> = {
    dark: "bg-[#17483d] text-[#f5f3ea]",
    green: "bg-[#e4eee6] text-[#315c47]",
    clay: "bg-[#f2e5dc] text-[#8c5038]",
    sand: "bg-[#eee9dc] text-[#685b3d]",
  };
  return (
    <article
      data-testid={`summary-${testId}`}
      className={`min-w-0 rounded-2xl p-4 sm:p-5 ${palettes[tone]}`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold opacity-80">{title}</span>
        <Icon className="size-4 shrink-0 opacity-75" />
      </div>
      <p className="mt-3 truncate text-xl font-extrabold tabular-nums sm:text-2xl" dir="ltr">
        {value}
        <span className="ms-1 text-[10px] font-bold opacity-70">دج</span>
      </p>
      {caption && <p className="mt-2 truncate text-[10px] font-semibold opacity-75">{caption}</p>}
    </article>
  );
}

function TabButton({
  active,
  onClick,
  icon: Icon,
  label,
  testId,
}: {
  active: boolean;
  onClick: () => void;
  icon: typeof Wallet;
  label: string;
  testId: string;
}) {
  return (
    <button
      type="button"
      data-testid={testId}
      onClick={onClick}
      className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-3 py-3 text-sm font-bold transition ${active ? "border-[#17483d] text-[#17483d]" : "border-transparent text-[#77817b] hover:text-[#33473f]"}`}
    >
      <Icon className="size-4" />
      {label}
    </button>
  );
}

function DebtList({
  debts,
  onPay,
}: {
  debts: QworxWorkshopDebt[];
  onPay: (debt: QworxWorkshopDebt) => void;
}) {
  if (!debts.length)
    return (
      <EmptyState
        icon={HandCoins}
        title="لا توجد ذمم مسجلة"
        note="سجّل ما لك أو ما عليك لتتابع الاستحقاقات والدفعات."
      />
    );
  return (
    <div className="space-y-3">
      {debts.map((debt) => {
        const remaining = Math.max(0, amount(debt.amount) - amount(debt.paidAmount));
        const isPayable = debt.direction === "payable";
        const overdue = debt.dueDate && debt.dueDate.slice(0, 10) < today() && remaining > 0;
        return (
          <article
            key={debt.id}
            data-testid={`card-debt-${debt.id}`}
            className="rounded-2xl border border-[#e2e3da] bg-[#fbfaf6] p-4 sm:p-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="truncate font-extrabold">{debt.counterpartyName}</h3>
                  <span
                    className={`rounded-full px-2 py-1 text-[10px] font-bold ${isPayable ? "bg-[#f2e5dc] text-[#874b35]" : "bg-[#e4eee6] text-[#356048]"}`}
                  >
                    {isPayable ? "عليك" : "لك"}
                  </span>
                  {overdue && (
                    <span className="rounded-full bg-[#f8e5de] px-2 py-1 text-[10px] font-bold text-[#984b37]">
                      متأخر
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-[#77817b]">
                  {partyLabel(debt.counterpartyType)} · استحقاق {dateLabel(debt.dueDate)}
                </p>
              </div>
              <p className="shrink-0 text-end text-lg font-extrabold tabular-nums" dir="ltr">
                {money(remaining)} <span className="text-[10px] text-[#849087]">دج</span>
              </p>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl bg-[#f2f1eb] px-3 py-2.5 text-xs">
              <div>
                <span className="text-[#7c857e]">الإجمالي</span>
                <strong className="mt-1 block tabular-nums">{money(debt.amount)} دج</strong>
              </div>
              <div>
                <span className="text-[#7c857e]">المدفوع</span>
                <strong className="mt-1 block tabular-nums">{money(debt.paidAmount)} دج</strong>
              </div>
            </div>
            {debt.note && <p className="mt-3 text-xs leading-5 text-[#69756e]">{debt.note}</p>}
            {remaining > 0 && (
              <button
                type="button"
                data-testid={`button-pay-debt-${debt.id}`}
                onClick={() => onPay(debt)}
                className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#cbd8ce] bg-[#eef4ed] px-3 py-2.5 text-sm font-bold text-[#315d48] hover:bg-[#e2eee4]"
              >
                <CirclePlus className="size-4" /> {isPayable ? "تسجيل دفعة" : "تسجيل تحصيل"}
              </button>
            )}
            {!remaining && (
              <p className="mt-3 text-center text-xs font-bold text-[#51735f]">
                تمت التصفية بالكامل
              </p>
            )}
          </article>
        );
      })}
    </div>
  );
}

function SalesList({ sales }: { sales: QworxWorkshopSale[] }) {
  if (!sales.length)
    return (
      <EmptyState
        icon={ReceiptText}
        title="لا توجد مبيعات مسجلة"
        note="أضف أول عملية بيع لمتابعة العربون والمبالغ المستلمة."
      />
    );
  return (
    <div className="space-y-3">
      {sales.map((sale) => {
        const due = Math.max(0, amount(sale.totalAmount) - amount(sale.paidAmount));
        return (
          <article
            key={sale.id}
            data-testid={`card-sale-${sale.id}`}
            className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#e2e3da] bg-[#fbfaf6] p-4 sm:p-5"
          >
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-extrabold">{sale.buyerName}</h3>
                <StatusPill status={sale.paymentStatus} />
              </div>
              <p className="mt-1 text-xs text-[#77817b]">
                {sale.productType} · {dateLabel(sale.saleDate)}
              </p>
              {sale.note && <p className="mt-2 text-xs text-[#69756e]">{sale.note}</p>}
            </div>
            <div className="grid min-w-[140px] grid-cols-2 gap-3 text-end">
              <div>
                <span className="block text-[10px] text-[#7c857e]">قيمة البيع</span>
                <strong className="mt-1 block tabular-nums">{money(sale.totalAmount)} دج</strong>
              </div>
              <div>
                <span className="block text-[10px] text-[#7c857e]">
                  {due > 0 ? "المتبقي" : "المستلم"}
                </span>
                <strong
                  className={`mt-1 block tabular-nums ${due ? "text-[#985b3d]" : "text-[#315d48]"}`}
                >
                  {money(due || sale.paidAmount)} دج
                </strong>
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}

function MovementList({ movements }: { movements: QworxWorkshopMoneyMovement[] }) {
  if (!movements.length)
    return (
      <EmptyState
        icon={Landmark}
        title="دفتر الحركة فارغ"
        note="سجّل المدخول أو المصروف مع سببه وتاريخه."
      />
    );
  return (
    <div className="overflow-hidden rounded-2xl border border-[#e2e3da] bg-[#fbfaf6]">
      {movements.map((movement, index) => (
        <article
          key={movement.id}
          data-testid={`row-movement-${movement.id}`}
          className={`flex items-center gap-3 p-4 sm:px-5 ${index ? "border-t border-[#ecebe4]" : ""}`}
        >
          <span
            className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${movement.kind === "income" ? "bg-[#e4eee6] text-[#38664d]" : "bg-[#f2e5dc] text-[#92563b]"}`}
          >
            {movement.kind === "income" ? (
              <ArrowDownRight className="size-5" />
            ) : (
              <ArrowUpLeft className="size-5" />
            )}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate font-bold">{movement.reason}</p>
            <p className="mt-1 text-xs text-[#7c857e]">
              {movement.kind === "income" ? "مدخول" : "مصروف"} · {dateLabel(movement.movementDate)}
            </p>
          </div>
          <strong
            className={`shrink-0 text-sm font-extrabold tabular-nums ${movement.kind === "income" ? "text-[#38664d]" : "text-[#92563b]"}`}
            dir="ltr"
          >
            {movement.kind === "income" ? "+" : "−"}
            {money(movement.amount)} دج
          </strong>
        </article>
      ))}
    </div>
  );
}

function StatusPill({ status }: { status: string }) {
  const label = status === "paid" ? "خالص" : status === "deposit" ? "عربون" : "كريدي";
  const style =
    status === "paid"
      ? "bg-[#e4eee6] text-[#38664d]"
      : status === "deposit"
        ? "bg-[#eee9dc] text-[#76643b]"
        : "bg-[#f2e5dc] text-[#92563b]";
  return (
    <span
      data-testid={`status-payment-${status}`}
      className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${style}`}
    >
      {label}
    </span>
  );
}

function EmptyState({
  icon: Icon,
  title,
  note,
}: {
  icon: typeof Wallet;
  title: string;
  note: string;
}) {
  return (
    <div className="grid justify-items-center rounded-2xl border border-dashed border-[#cfd6cd] bg-[#f8f7f1] px-5 py-12 text-center">
      <span className="flex size-12 items-center justify-center rounded-2xl bg-[#e9ede5] text-[#4e6a59]">
        <Icon className="size-5" />
      </span>
      <h3 className="mt-4 font-extrabold">{title}</h3>
      <p className="mt-1 max-w-xs text-sm leading-6 text-[#77817b]">{note}</p>
    </div>
  );
}

function LoadingState() {
  return (
    <div role="status" data-testid="status-finance-loading" className="mt-5 space-y-3">
      <span className="sr-only">جارٍ تحميل الدفتر</span>
      {[0, 1, 2].map((item) => (
        <div key={item} className="h-24 animate-pulse rounded-2xl bg-[#e8e9e1]" />
      ))}
    </div>
  );
}

function EntryForm({
  kind,
  busy,
  onCancel,
  onSubmit,
}: {
  kind: Exclude<FormKind, "payment" | null>;
  busy: boolean;
  onCancel: () => void;
  onSubmit: (data: Record<string, unknown>) => Promise<void>;
}) {
  const [paidAmount, setPaidAmount] = useState("");
  const [status, setStatus] = useState<"paid" | "deposit" | "credit">("paid");
  const [validationError, setValidationError] = useState("");
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget).entries());
    if (kind === "debt")
      await onSubmit({
        counterpartyName: String(data["counterpartyName"]).trim(),
        counterpartyType: String(data["counterpartyType"]),
        direction: String(data["direction"]),
        amount: Number(data["amount"]),
        paidAmount: Number(data["paidAmount"] || 0),
        dueDate: String(data["dueDate"]),
        note: String(data["note"] || "").trim() || undefined,
      });
    if (kind === "sale") {
      const totalAmount = Number(data["totalAmount"]);
      const received =
        status === "paid" ? totalAmount : status === "credit" ? 0 : Number(data["paidAmount"] || 0);
      if (status === "deposit" && (received <= 0 || received >= totalAmount)) {
        setValidationError("العربون يجب أن يكون أكبر من صفر وأقل من السعر الإجمالي.");
        return;
      }
      setValidationError("");
      await onSubmit({
        buyerName: String(data["buyerName"]).trim(),
        productType: String(data["productType"]).trim(),
        totalAmount,
        paymentStatus: status,
        paidAmount: received,
        saleDate: String(data["saleDate"]),
        note: String(data["note"] || "").trim() || undefined,
      });
    }
    if (kind === "movement")
      await onSubmit({
        kind: String(data["kind"]),
        amount: Number(data["amount"]),
        reason: String(data["reason"]).trim(),
        movementDate: String(data["movementDate"]),
      });
  };
  const title = kind === "debt" ? "ذمة جديدة" : kind === "sale" ? "بيع جديد" : "حركة مالية جديدة";
  const inputClass =
    "mt-1.5 h-11 w-full rounded-xl border border-[#dce0d8] bg-[#fffefa] px-3 text-sm text-[#27332e] outline-none transition focus:border-[#6f9381] focus:ring-2 focus:ring-[#6f9381]/15";
  const labelClass = "block text-xs font-bold text-[#65716a]";
  return (
    <form
      onSubmit={submit}
      data-testid={`form-${kind}`}
      className="my-5 rounded-2xl border border-[#dce0d8] bg-[#fbfaf6] p-4 shadow-sm sm:p-5"
    >
      <div className="mb-4 flex items-center justify-between">
        <h2 className="font-extrabold">{title}</h2>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg p-2 text-[#748079] hover:bg-[#eeeee7]"
          aria-label="إلغاء"
        >
          <X className="size-4" />
        </button>
      </div>
      {kind === "debt" && (
        <div className="grid gap-3 sm:grid-cols-2">
          <label className={labelClass}>
            اسم الطرف
            <WesternNumericInput
              className={inputClass}
              name="counterpartyName"
              required
              autoFocus
              placeholder="مثال: ورشة النور"
              data-testid="input-debt-counterparty"
            />
          </label>
          <label className={labelClass}>
            نوع الطرف
            <select name="counterpartyType" className={inputClass}>
              <option value="supplier">مورد</option>
              <option value="customer">زبون</option>
              <option value="worker">حرفي</option>
            </select>
          </label>
          <label className={labelClass}>
            الذمة
            <select name="direction" className={inputClass}>
              <option value="payable">علينا — مستحق الدفع</option>
              <option value="receivable">لنا — مستحق التحصيل</option>
            </select>
          </label>
          <label className={labelClass}>
            المبلغ الإجمالي (دج)
            <WesternNumericInput
              className={inputClass}
              type="number"
              min="1"
              step="1"
              name="amount"
              required
              inputMode="decimal"
              data-testid="input-debt-amount"
            />
          </label>
          <label className={labelClass}>
            المدفوع الآن (دج)
            <WesternNumericInput
              className={inputClass}
              type="number"
              min="0"
              step="1"
              name="paidAmount"
              defaultValue="0"
              inputMode="decimal"
            />
          </label>
          <label className={labelClass}>
            تاريخ الاستحقاق
            <WesternNumericInput
              className={inputClass}
              type="date"
              name="dueDate"
              required
              defaultValue={today()}
            />
          </label>
          <label className={`${labelClass} sm:col-span-2`}>
            ملاحظة <span className="font-normal text-[#8a938d]">(اختياري)</span>
            <input className={inputClass} name="note" placeholder="تفاصيل تساعدك على التذكر" />
          </label>
        </div>
      )}
      {kind === "sale" && (
        <div className="grid gap-3 sm:grid-cols-2">
          <label className={labelClass}>
            اسم الزبون أو المحل
            <input
              className={inputClass}
              name="buyerName"
              required
              autoFocus
              data-testid="input-sale-buyer"
            />
          </label>
          <label className={labelClass}>
            نوع الصالون
            <input
              className={inputClass}
              name="productType"
              required
              placeholder="صالون زاوية، مودرن…"
            />
          </label>
          <label className={labelClass}>
            السعر الإجمالي (دج)
            <input
              className={inputClass}
              type="number"
              min="1"
              step="1"
              name="totalAmount"
              required
              inputMode="decimal"
            />
          </label>
          <label className={labelClass}>
            حالة الدفع
            <select
              value={status}
              onChange={(event) => setStatus(event.target.value as typeof status)}
              className={inputClass}
              name="paymentStatus"
            >
              <option value="paid">خالص</option>
              <option value="deposit">عربون</option>
              <option value="credit">كريدي</option>
            </select>
          </label>
          {status === "deposit" && (
            <label className={labelClass}>
              مبلغ العربون (دج)
              <WesternNumericInput
                className={inputClass}
                type="number"
                min="1"
                step="1"
                name="paidAmount"
                required
                value={paidAmount}
                onChange={(event) => setPaidAmount(event.target.value)}
                inputMode="decimal"
              />
            </label>
          )}
          <label className={labelClass}>
            تاريخ البيع
                <WesternNumericInput
              className={inputClass}
              type="date"
              name="saleDate"
              required
              defaultValue={today()}
            />
          </label>
          <label className={`${labelClass} sm:col-span-2`}>
            ملاحظة <span className="font-normal text-[#8a938d]">(اختياري)</span>
            <input className={inputClass} name="note" />
          </label>
        </div>
      )}
      {kind === "movement" && (
        <div className="grid gap-3 sm:grid-cols-2">
          <label className={labelClass}>
            نوع الحركة
            <select name="kind" className={inputClass}>
              <option value="income">مدخول</option>
              <option value="expense">مصروف</option>
            </select>
          </label>
          <label className={labelClass}>
            المبلغ (دج)
            <WesternNumericInput
              className={inputClass}
              type="number"
              min="1"
              step="1"
              name="amount"
              required
              autoFocus
              inputMode="decimal"
            />
          </label>
          <label className={labelClass}>
            السبب
            <input
              className={inputClass}
              name="reason"
              required
              placeholder="مثال: شراء قماش، نقل…"
            />
          </label>
          <label className={labelClass}>
            التاريخ
            <input
              className={inputClass}
              type="date"
              name="movementDate"
              required
              defaultValue={today()}
            />
          </label>
        </div>
      )}
      {validationError && (
        <p role="alert" className="mt-3 text-xs font-semibold text-[#963d2e]">
          {validationError}
        </p>
      )}
      <div className="mt-5 flex gap-2">
        <button
          type="submit"
          disabled={busy}
          data-testid="button-submit-finance-form"
          className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#17483d] px-4 py-3 text-sm font-bold text-white transition hover:bg-[#103a31] disabled:cursor-wait disabled:opacity-60"
        >
          {busy && <LoaderCircle className="size-4 animate-spin" />}
          {busy ? "جارٍ الحفظ…" : "حفظ في الدفتر"}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={onCancel}
          className="rounded-xl border border-[#dce0d8] px-4 py-3 text-sm font-bold text-[#68736d]"
        >
          إلغاء
        </button>
      </div>
    </form>
  );
}

function PaymentForm({
  debt,
  busy,
  onCancel,
  onSubmit,
}: {
  debt: QworxWorkshopDebt;
  busy: boolean;
  onCancel: () => void;
  onSubmit: (amount: number) => Promise<void>;
}) {
  const outstanding = Math.max(0, amount(debt.amount) - amount(debt.paidAmount));
  const [value, setValue] = useState(String(outstanding));
  const [error, setError] = useState("");
  const isPayable = debt.direction === "payable";
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const numeric = Number(value);
    if (!numeric || numeric <= 0 || numeric > outstanding) {
      setError(`أدخل مبلغاً أكبر من صفر ولا يتجاوز ${money(outstanding)} دج.`);
      return;
    }
    await onSubmit(numeric);
  };
  return (
    <form
      onSubmit={submit}
      data-testid="form-debt-payment"
      className="my-5 rounded-2xl border border-[#cfd9cf] bg-[#eff4ed] p-4 sm:p-5"
    >
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-bold text-[#607268]">
            {isPayable ? "دفعة للمورد / الطرف" : "تحصيل من الزبون / الطرف"}
          </p>
          <h2 className="mt-1 font-extrabold">{debt.counterpartyName}</h2>
        </div>
        <button type="button" onClick={onCancel} aria-label="إلغاء" className="rounded-lg p-2">
          <X className="size-4" />
        </button>
      </div>
      <p className="mt-3 text-xs text-[#68776d]">
        المتبقي: <strong className="tabular-nums">{money(outstanding)} دج</strong>
      </p>
      <label className="mt-4 block text-xs font-bold text-[#526359]">
        مبلغ الدفعة (دج)
        <WesternNumericInput
          autoFocus
          data-testid="input-debt-payment-amount"
          className="mt-1.5 h-12 w-full rounded-xl border border-[#cad6ca] bg-[#fffefa] px-3 text-base font-bold outline-none focus:border-[#648675]"
          type="number"
          min="1"
          max={outstanding}
          step="1"
          required
          value={value}
          onChange={(event) => {
            setValue(event.target.value);
            setError("");
          }}
          inputMode="decimal"
        />
      </label>
      {error && (
        <p role="alert" className="mt-2 text-xs font-semibold text-[#963d2e]">
          {error}
        </p>
      )}
      <div className="mt-4 flex gap-2">
        <button
          type="submit"
          disabled={busy}
          className="flex-1 rounded-xl bg-[#315d48] px-4 py-3 text-sm font-bold text-white disabled:opacity-60"
        >
          {busy ? "جارٍ التسجيل…" : "تسجيل الدفعة"}
        </button>
        <button
          type="button"
          onClick={onCancel}
          disabled={busy}
          className="rounded-xl border border-[#cbd6cc] px-4 py-3 text-sm font-bold text-[#607268]"
        >
          إلغاء
        </button>
      </div>
    </form>
  );
}

function partyLabel(type: QworxWorkshopDebt["counterpartyType"]) {
  return type === "supplier" ? "مورد" : type === "customer" ? "زبون" : "حرفي";
}
