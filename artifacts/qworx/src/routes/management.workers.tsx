import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, ChevronDown, ClipboardList, Plus, UserRound, Wallet } from "lucide-react";
import { useMemo, useState } from "react";

import { WesternNumericInput } from "@/components/WesternNumericInput";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/lib/i18n";
import {
  defaultWorkshopStages,
  useQworxState,
  type QworxWorkshopStage,
} from "@/lib/qworx";

export const Route = createFileRoute("/management/workers")({ component: WorkerAccounts });

const formatMoney = (amount: number) =>
  `${new Intl.NumberFormat("ar-DZ-u-nu-latn", { minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(amount)} دج`;
const sumMoney = (amounts: number[]) =>
  amounts.reduce(
    (sumCents, amount) => sumCents + Math.round((amount + Number.EPSILON) * 100),
    0,
  ) / 100;
const isValidMoneyDraft = (amount: number) =>
  Number.isFinite(amount) &&
  amount >= 0 &&
  amount <= 9_999_999_999.99 &&
  Math.abs(Number(amount.toFixed(2)) - amount) < 0.000001;
const formatPeriod = (start: string, end: string) =>
  `${new Intl.DateTimeFormat("ar-DZ-u-nu-latn", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(`${start}T12:00:00Z`))} — ${new Intl.DateTimeFormat("ar-DZ-u-nu-latn", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(`${end}T12:00:00Z`))}`;

function WorkerAccounts() {
  const { dir } = useI18n();
  const { state, isLoading, isError, refetch, action } = useQworxState();
  const [selectedWorker, setSelectedWorker] = useState<string | null>(null);
  const [settlementMessage, setSettlementMessage] = useState("");
  const [workTitle, setWorkTitle] = useState("");
  const [workStage, setWorkStage] = useState("");
  const [workUnits, setWorkUnits] = useState("1");
  const [workerId, setWorkerId] = useState("");
  const [workOrderId, setWorkOrderId] = useState("");
  const [workModelId, setWorkModelId] = useState("");
  const [manualPrice, setManualPrice] = useState("");
  const [availablePriceEdits, setAvailablePriceEdits] = useState<Record<string, string>>({});
  const [workMessage, setWorkMessage] = useState("");
  const [workError, setWorkError] = useState("");
  const [workerRolesDraft, setWorkerRolesDraft] = useState<Record<string, string[]>>({});
  const [rolesMessage, setRolesMessage] = useState("");
  const [rolesError, setRolesError] = useState("");
  const workers = (state?.relations ?? []).flatMap((item) => (item.profile ? [item.profile] : []));
  const isSewingOwner = state?.profile?.role === "sewing";
  const entries = (state?.payroll ?? []).filter((task) => task.workerId === selectedWorker);
  const total = sumMoney(entries.map((entry) => entry.payDzd ?? 0));
  const settings = state?.workshopSettings?.find((item) => item.workshopId === state?.workshop?.id);
  const stages = (settings?.stages ?? (isSewingOwner ? [] : defaultWorkshopStages)).filter(
    (stage) => stage.active,
  );
  const selectedStage = stages.find((stage) => stage.key === workStage) ?? stages[0];
  const orders = isSewingOwner ? (state?.sewingOrders ?? []) : (state?.workshopOrders ?? []);
  const models = isSewingOwner ? (state?.sewingModels ?? []) : (state?.workshopModels ?? []);
  const availableOwnerTasks = (state?.tasks ?? []).filter(
    (task) => task.status === "available" && !task.workerId,
  );
  const stagePrice = state?.workshopStagePrices?.find(
    (price) => price.stageKey === selectedStage?.key,
  );
  const modelStagePrice = state?.workshopModelStagePrices?.find(
    (price) => price.modelId === workModelId && price.stageKey === selectedStage?.key,
  );
  const selectedPriceBasis = modelStagePrice?.basis ?? stagePrice?.basis;
  const needsManualPrice =
    selectedPriceBasis === "manual" ||
    (!selectedPriceBasis && (isSewingOwner || Boolean(settings)));
  const taskStageLabel = (task: (typeof availableOwnerTasks)[number]) =>
    settings?.stages.find((stage) => stage.key === task.stage)?.label ?? task.stage;
  const workersWithoutStages = !isSewingOwner
    ? (state?.relations ?? []).filter(
        (relation) =>
          relation.profile && !(relation.membership.workshopRoles?.length ?? 0),
      )
    : [];
  const selectedWorkerMembership = (state?.relations ?? []).find(
    (relation) => relation.profile?.id === selectedWorker,
  )?.membership;
  const selectedWorkerRoles = selectedWorker
    ? workerRolesDraft[selectedWorker] ??
      selectedWorkerMembership?.workshopRoles ??
      []
    : [];
  const periodGroups = useMemo(() => {
    const groups = new Map<string, typeof entries>();
    for (const task of entries) {
      const key = task.payrollPeriod?.key ?? "weekly:غير محدد";
      groups.set(key, [...(groups.get(key) ?? []), task]);
    }
    return [...groups.entries()].sort(([left], [right]) => right.localeCompare(left));
  }, [entries]);

  const settlePayroll = async (periodKey?: string) => {
    if (!selectedWorker || total <= 0) return;
    const selectedTotal = periodKey
      ? sumMoney(entries
          .filter((task) => task.payrollPeriod?.key === periodKey)
          .map((task) => task.payDzd ?? 0))
      : total;
    if (selectedTotal <= 0) return;
    const periodName = periodKey
      ? `الفترة ${periodKey.slice(periodKey.indexOf(":") + 1)}`
      : "كل الفترات";
    if (!window.confirm(`تأكيد تصفية ${periodName} بمبلغ ${formatMoney(selectedTotal)}؟`)) return;
    try {
      const response = await action.mutateAsync({
        data: {
          action: "settlePayroll",
          data: { workerId: selectedWorker, ...(periodKey ? { periodKey } : { settleAll: true }) },
        },
      });
      const count = Number(response.result?.["settledCount"] ?? 0);
      setSettlementMessage(
        `تمت تسوية ${count} عملاً بقيمة ${formatMoney(Number(response.result?.["totalDzd"] ?? 0))}.`,
      );
    } catch {
      setSettlementMessage("تعذر تصفية الحساب. تحقق من الاتصال ثم حاول مجدداً.");
    }
  };

  const recordWork = async () => {
    setWorkError("");
    setWorkMessage("");
    if (
      !selectedStage ||
      !workTitle.trim() ||
      !Number.isSafeInteger(Number(workUnits)) ||
      Number(workUnits) < 1
    ) {
      setWorkError("أدخل اسم العمل وكمية صحيحة.");
      return;
    }
    const isOwnerRecord = selectedStage.workMode === "owner_record";
    const isAssigned = selectedStage.workMode === "assigned";
    if ((isOwnerRecord || isAssigned) && !workerId) {
      setWorkError("اختر العامل أولاً.");
      return;
    }
    if (needsManualPrice && manualPrice === "") {
      setWorkError("أدخل السعر اليدوي لهذه المرحلة قبل إنشاء العمل.");
      return;
    }
    try {
      const actionName = isOwnerRecord ? "recordWorkerTask" : "createTask";
      await action.mutateAsync({
        data: {
          action: actionName,
          data: {
            title: workTitle.trim(),
            stage: selectedStage.key,
            units: Number(workUnits),
            ...(isAssigned || isOwnerRecord ? { workerId } : {}),
            ...(workOrderId ? { orderId: workOrderId } : {}),
            ...(workModelId ? { modelId: workModelId } : {}),
            ...(manualPrice !== "" ? { manualPriceDzd: Number(manualPrice) } : {}),
          },
        },
      });
      setWorkTitle("");
      setWorkUnits("1");
      setManualPrice("");
      setWorkOrderId("");
      setWorkModelId("");
      setWorkMessage(isOwnerRecord ? "تم تسجيل العمل المنجز للعامل." : "تم إنشاء العمل وحفظ سعره.");
    } catch {
      setWorkError("تعذر حفظ العمل. تحقق من إعداد المرحلة والعامل والسعر.");
    }
  };

  const workModeLabel = (mode: string) =>
    mode === "assigned"
      ? "إسناد للعامل"
      : mode === "self_report"
        ? "العامل يسجل الإنجاز"
        : mode === "owner_record"
          ? "المالك يسجل الإنجاز"
          : "سوق العمل";

  const saveWorkerRoles = async () => {
    if (!selectedWorker) return;
    setRolesError("");
    setRolesMessage("");
    try {
      await action.mutateAsync({
        data: {
          action: "setWorkshopWorkerRoles",
          data: {
            workerId: selectedWorker,
            workshopRoles: selectedWorkerRoles,
          },
        },
      });
      setWorkerRolesDraft((current) => {
        const next = { ...current };
        delete next[selectedWorker];
        return next;
      });
      setRolesMessage("تم حفظ مراحل العامل.");
    } catch {
      setRolesError("تعذر حفظ مراحل العامل. حاول مجدداً.");
    }
  };

  const editTaskPrice = async (taskId: string) => {
    const payDzd = Number(availablePriceEdits[taskId]);
    if (!isValidMoneyDraft(payDzd)) {
      setWorkError("أدخل أجراً صحيحاً غير سالب.");
      return;
    }
    try {
      await action.mutateAsync({ data: { action: "updateTaskPay", data: { taskId, payDzd } } });
      setWorkMessage("تم تحديث الأجر للعمل المتاح.");
      setWorkError("");
    } catch {
      setWorkError("تعذر تحديث الأجر. قد يكون العمل حُجز بالفعل.");
    }
  };

  const cancelAvailableTask = async (taskId: string) => {
    if (!window.confirm("إلغاء هذا العمل المتاح؟")) return;
    try {
      await action.mutateAsync({ data: { action: "cancelTask", data: { taskId } } });
      setWorkMessage("تم إلغاء العمل المتاح.");
      setWorkError("");
    } catch {
      setWorkError("تعذر إلغاء العمل. قد يكون حُجز بالفعل.");
    }
  };

  return (
    <main dir={dir} className="mx-auto min-h-screen max-w-md bg-background px-5 pb-12 pt-10">
      {isSewingOwner ? (
        <Link
          to="/sewing"
          search={{ tab: "orders" }}
          className="inline-flex items-center gap-2 text-sm font-semibold text-muted-foreground"
        >
          <ArrowRight className="size-4 rtl:rotate-180" /> إدارة ورشة الخياطة
        </Link>
      ) : (
        <Link
          to="/management"
          className="inline-flex items-center gap-2 text-sm font-semibold text-muted-foreground"
        >
          <ArrowRight className="size-4 rtl:rotate-180" /> لوحة الإدارة
        </Link>
      )}
      <h1 className="mt-6 text-2xl font-extrabold text-foreground">إدارة العمال والمحاسبة</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        الأجور محفوظة مع كل عمل، وتظهر كل الأعمال المنجزة غير المسوّاة ضمن فتراتها.
      </p>
      <Link
        to="/management/work-settings"
        className="mt-4 flex items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4 text-sm font-bold text-foreground"
      >
        <span>إعداد مراحل العمل وفترات الأجور</span>
        <ArrowRight className="size-4 text-muted-foreground rtl:rotate-180" />
      </Link>
      {!isSewingOwner && (
        <Link
          to="/management/orders"
          className="mt-3 flex items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4 text-sm font-bold text-foreground"
        >
          <span className="inline-flex items-center gap-3">
            <span className="flex size-9 items-center justify-center rounded-xl bg-surface">
              <ClipboardList className="size-4" />
            </span>
            طلبات وسوق عمل الورشة
          </span>
          <ArrowRight className="size-4 text-muted-foreground rtl:rotate-180" />
        </Link>
      )}

      <section className="mt-5 rounded-2xl bg-card p-4">
        <h2 className="font-extrabold">إضافة عمل يدوياً</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          يُحفظ السعر الحالي كنسخة ثابتة لهذا العمل.
        </p>
        {isSewingOwner && !settings && (
          <p className="mt-3 rounded-xl bg-surface p-3 text-xs text-muted-foreground">
            ابدأ بإعداد مراحل الخياطة وطريقة العمل قبل إضافة أعمال يدوية.
          </p>
        )}
        <Input
          value={workTitle}
          onChange={(event) => setWorkTitle(event.target.value)}
          placeholder="اسم العمل أو الموديل"
          className="mt-3 h-11"
        />
        <label className="mt-3 block text-xs font-bold text-muted-foreground">
          المرحلة وطريقة العمل
          <select
            value={workStage || stages[0]?.key || ""}
            onChange={(event) => setWorkStage(event.target.value)}
            className="mt-1 h-11 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground"
          >
            {stages.map((stage) => (
              <option key={stage.key} value={stage.key}>
                {stage.label} · {workModeLabel(stage.workMode)}
              </option>
            ))}
          </select>
        </label>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <label className="text-xs font-bold text-muted-foreground">
            عدد القطع
            <WesternNumericInput
              type="text"
              inputMode="numeric"
              min="1"
              value={workUnits}
              onChange={(event) => setWorkUnits(event.target.value)}
              className="mt-1 h-11 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground"
            />
          </label>
          <label className="text-xs font-bold text-muted-foreground">
            سعر يدوي للطلب {needsManualPrice ? "(مطلوب)" : "(اختياري)"}
            <WesternNumericInput
              type="text"
              inputMode="decimal"
              min="0"
              step="any"
              value={manualPrice}
              onChange={(event) => setManualPrice(event.target.value)}
              placeholder="دج"
              className="mt-1 h-11 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground"
            />
          </label>
        </div>
        {(selectedStage?.workMode === "assigned" || selectedStage?.workMode === "owner_record") && (
          <label className="mt-3 block text-xs font-bold text-muted-foreground">
            العامل
            <select
              value={workerId}
              onChange={(event) => setWorkerId(event.target.value)}
              className="mt-1 h-11 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground"
            >
              <option value="">اختر العامل</option>
              {workers.map((worker) => (
                <option key={worker.id} value={worker.id}>
                  {worker.name}
                </option>
              ))}
            </select>
          </label>
        )}
        {selectedStage?.workMode === "self_report" && (
          <p className="mt-3 rounded-xl bg-surface p-3 text-xs text-muted-foreground">
            العامل يسجل الإنجاز من سوق العمل بعد إتمامه.
          </p>
        )}
        {selectedStage?.workMode === "market" && workers.length > 0 && (
          <p className="mt-2 text-xs text-muted-foreground">
            ينشئ هذا عملاً متاحاً لجميع العمال المرتبطين.
          </p>
        )}
        {orders.length > 0 && (
          <select
            value={workOrderId}
            onChange={(event) => setWorkOrderId(event.target.value)}
            className="mt-3 h-11 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground"
          >
            <option value="">ربط بطلبية (اختياري)</option>
            {orders.map((order) => (
              <option key={order.id} value={order.id}>
                {order.title}
              </option>
            ))}
          </select>
        )}
        {models.length > 0 && (
          <select
            value={workModelId}
            onChange={(event) => setWorkModelId(event.target.value)}
            className="mt-3 h-11 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground"
          >
            <option value="">موديل للتسعير (اختياري)</option>
            {models.map((model) => (
              <option key={model.id} value={model.id}>
                {model.name || ("typeLabel" in model ? model.typeLabel : "") || "موديل"}
              </option>
            ))}
          </select>
        )}
        {workError && (
          <p role="alert" className="mt-3 text-sm text-destructive">
            {workError}
          </p>
        )}
        {workMessage && (
          <p role="status" className="mt-3 text-sm text-emerald-700">
            {workMessage}
          </p>
        )}
        <Button
          type="button"
          onClick={() => void recordWork()}
          disabled={
            action.isPending ||
            (isSewingOwner && !settings) ||
            !selectedStage ||
            selectedStage?.workMode === "self_report"
          }
          className="mt-4 min-h-11 w-full"
        >
          <Plus className="me-2 size-4" />
          {selectedStage?.workMode === "owner_record" ? "تسجيل عمل منجز للعامل" : "إنشاء العمل"}
        </Button>
      </section>

      {availableOwnerTasks.length > 0 && (
        <section className="mt-4 space-y-2">
          <h2 className="px-1 font-extrabold">أعمال متاحة للسوق</h2>
          {availableOwnerTasks.map((task) => (
            <article key={task.id} className="rounded-2xl bg-card p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold">{task.title}</h3>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {taskStageLabel(task)} · القطعة {task.unitNumber ?? 1} من {task.unitCount ?? 1}
                  </p>
                </div>
                <span className="text-xs font-bold">{formatMoney(task.payDzd ?? 0)}</span>
              </div>
              <div className="mt-3 flex gap-2">
                <WesternNumericInput
                  type="text"
                  inputMode="decimal"
                  min="0"
                  step="any"
                  value={availablePriceEdits[task.id] ?? String(task.payDzd ?? 0)}
                  onChange={(event) =>
                    setAvailablePriceEdits((previous) => ({
                      ...previous,
                      [task.id]: event.target.value,
                    }))
                  }
                  aria-label={`تعديل أجر ${task.title}`}
                  className="h-10 min-w-0 flex-1 rounded-lg border border-border bg-background px-3 text-sm"
                />
                <Button
                  type="button"
                  variant="outline"
                  disabled={action.isPending}
                  onClick={() => void editTaskPrice(task.id)}
                >
                  حفظ الأجر
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  disabled={action.isPending}
                  onClick={() => void cancelAvailableTask(task.id)}
                >
                  إلغاء
                </Button>
              </div>
            </article>
          ))}
        </section>
      )}

      {workersWithoutStages.length > 0 && (
        <section
          className="mt-5 rounded-2xl border border-amber-300 bg-amber-50 p-4"
          data-testid="workers-without-stages-warning"
        >
          <p className="text-sm font-bold text-amber-950">
            هؤلاء العمال لا يرون أي عمل حتى تحدد مراحلهم
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {workersWithoutStages.map(({ profile }) =>
              profile ? (
                <button
                  key={profile.id}
                  type="button"
                  onClick={() => {
                    setSelectedWorker(profile.id);
                    window.setTimeout(
                      () =>
                        document
                          .getElementById("worker-stage-settings")
                          ?.scrollIntoView({ behavior: "smooth", block: "center" }),
                      0,
                    );
                  }}
                  className="min-h-10 rounded-lg bg-white px-3 text-xs font-bold text-amber-950"
                >
                  تحديد مراحل {profile.name}
                </button>
              ) : null,
            )}
          </div>
        </section>
      )}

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
        <section className="mt-5 space-y-4">
          {!isSewingOwner && (
            <section
              id="worker-stage-settings"
              className="rounded-2xl border border-border bg-card p-4"
              data-testid="worker-stage-settings"
            >
              <h2 className="font-bold">
                مراحل عمل {workers.find((worker) => worker.id === selectedWorker)?.name}
              </h2>
              <p className="mt-1 text-xs text-muted-foreground">
                لن تظهر لهذا العامل إلا الأعمال في المراحل المحددة.
              </p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                {stages.map((stage) => (
                  <label
                    key={stage.key}
                    className="flex min-h-11 items-center gap-2 rounded-lg border border-border px-3 text-xs font-semibold"
                  >
                    <input
                      type="checkbox"
                      checked={selectedWorkerRoles.includes(stage.key)}
                      onChange={(event) =>
                        setWorkerRolesDraft((current) => ({
                          ...current,
                          [selectedWorker]: event.target.checked
                            ? [...selectedWorkerRoles, stage.key]
                            : selectedWorkerRoles.filter((key) => key !== stage.key),
                        }))
                      }
                    />
                    {stage.label}
                  </label>
                ))}
              </div>
              {rolesError && (
                <p role="alert" className="mt-3 text-xs text-destructive">
                  {rolesError}
                </p>
              )}
              {rolesMessage && (
                <p role="status" className="mt-3 text-xs text-emerald-700">
                  {rolesMessage}
                </p>
              )}
              <Button
                type="button"
                onClick={() => void saveWorkerRoles()}
                disabled={action.isPending}
                className="mt-3 min-h-11 w-full"
              >
                حفظ مراحل العامل
              </Button>
            </section>
          )}
          <header className="flex items-center gap-3 rounded-2xl bg-card p-4">
            <Wallet className="size-5 text-primary" />
            <div>
              <h2 className="font-bold">
                حساب {workers.find((worker) => worker.id === selectedWorker)?.name}
              </h2>
              <p className="text-xs text-muted-foreground">
                {entries.length} عمل غير مسوّى · {formatMoney(total)}
              </p>
            </div>
          </header>
          {periodGroups.length ? (
            periodGroups.map(([periodKey, tasks]) => {
              const periodTotal = sumMoney(tasks.map((task) => task.payDzd ?? 0));
              const period = tasks[0]?.payrollPeriod;
              return (
                <section key={periodKey} className="overflow-hidden rounded-2xl bg-card shadow-sm">
                  <header className="flex items-center justify-between gap-2 border-b border-border p-4">
                    <div>
                      <h3 className="text-sm font-extrabold">
                        {period ? formatPeriod(period.start, period.end) : "فترة غير محددة"}
                      </h3>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {tasks.length} عمل · {formatMoney(periodTotal)}
                      </p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      disabled={action.isPending || periodTotal <= 0}
                      onClick={() => void settlePayroll(periodKey)}
                      className="min-h-10"
                    >
                      تسوية الفترة
                    </Button>
                  </header>
                  <div className="overflow-x-auto">
                    <table className="w-full text-right text-xs">
                      <thead className="bg-surface text-muted-foreground">
                        <tr>
                          <th className="px-3 py-3">التاريخ</th>
                          <th className="px-3 py-3">العمل</th>
                          <th className="px-3 py-3">الأجر</th>
                        </tr>
                      </thead>
                      <tbody>
                        {tasks.map((task) => (
                          <tr key={task.id} className="border-t border-border">
                            <td className="whitespace-nowrap px-3 py-3">
                              {task.completedAt
                                ? new Intl.DateTimeFormat("ar-DZ-u-nu-latn", {
                                    dateStyle: "medium",
                                    timeZone: "Africa/Algiers",
                                  }).format(new Date(task.completedAt))
                                : "—"}
                            </td>
                            <td className="px-3 py-3 font-semibold">
                              {task.title} · {taskStageLabel(task)}
                            </td>
                            <td className="whitespace-nowrap px-3 py-3">
                              {formatMoney(task.payDzd ?? 0)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              );
            })
          ) : (
            <p className="rounded-2xl bg-card p-5 text-center text-sm text-muted-foreground">
              لا توجد أعمال غير مسوّاة لهذا العامل.
            </p>
          )}
          {!!entries.length && (
            <Button
              type="button"
              variant="outline"
              disabled={action.isPending}
              onClick={() => void settlePayroll()}
              className="min-h-11 w-full"
            >
              تسوية كل الفترات · {formatMoney(total)}
            </Button>
          )}
          {settlementMessage && (
            <p role="status" className="text-center text-xs text-muted-foreground">
              {settlementMessage}
            </p>
          )}
        </section>
      )}
    </main>
  );
}
