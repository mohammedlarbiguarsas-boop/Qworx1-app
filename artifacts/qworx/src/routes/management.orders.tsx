import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  CalendarDays,
  ClipboardList,
  Copy,
  Package,
  Plus,
  UserRound,
  X,
  Sofa,
} from "lucide-react";
import { useState, type FormEvent } from "react";

import { QuantityCounter } from "@/components/QuantityCounter";
import { PhoneInput, WesternNumericInput } from "@/components/WesternNumericInput";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/lib/i18n";
import {
  defaultWorkshopStages,
  inventoryUnitLabel,
  useQworxState,
  type QworxWorkshopModel,
  type QworxWorkshopOrder,
} from "@/lib/qworx";
import { normalizeSalonModel, type SalonShape } from "@/lib/simple-salon";
import { groupSalonVariants, salonVariantLabel } from "@/lib/salon-variants";
import { isOpenWorkshopOrderStatus } from "@/lib/workshop-order-status";

export const Route = createFileRoute("/management/orders")({ component: WorkshopOrders });

const statusLabels: Record<QworxWorkshopOrder["status"], string> = {
  available: "متاحة",
  reserved: "محجوزة",
  inProgress: "قيد التنفيذ",
  completed: "منجزة",
  cancelled: "ملغاة",
  closed: "مغلقة",
};
const statusTone: Record<QworxWorkshopOrder["status"], string> = {
  available: "bg-surface text-secondary-foreground",
  reserved: "bg-amber-50 text-amber-900",
  inProgress: "bg-sky-50 text-sky-900",
  completed: "bg-emerald-50 text-emerald-800",
  cancelled: "bg-surface text-muted-foreground",
  closed: "bg-surface text-muted-foreground",
};
const fieldClass =
  "mt-1 h-11 w-full rounded-xl border border-border bg-background px-3 text-sm text-foreground";
const numberLabel = (value: string | number) =>
  new Intl.NumberFormat("ar-DZ-u-nu-latn", { maximumFractionDigits: 2 }).format(Number(value) || 0);
const salonShapeLabels: Record<SalonShape, string> = {
  normal: "عادي",
  L: "L",
  L_madouna: "L بمادونة",
  U: "U",
  U_madouna: "U بمادونة",
};
const savedModelDimensions = (model: QworxWorkshopModel) => {
  const normalized = normalizeSalonModel(model);
  const pieces = normalized.pieces
    .map((piece) =>
      piece.lengthCm == null
        ? piece.name
        : `${piece.name}: ${numberLabel(piece.lengthCm)} سم`,
    )
    .join("، ");
  return [
    salonShapeLabels[normalized.shape],
    `${numberLabel(normalized.seatCount)} مقاعد`,
    pieces,
  ]
    .filter(Boolean)
    .join(" · ");
};
const dateLabel = (value?: string | null) =>
  value
    ? new Intl.DateTimeFormat("ar-DZ-u-nu-latn", { dateStyle: "medium", timeZone: "Africa/Algiers" }).format(
        new Date(`${value}T12:00:00Z`),
      )
    : "غير محدد";
const timestampLabel = (value: string) =>
  new Intl.DateTimeFormat("ar-DZ-u-nu-latn", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Africa/Algiers",
  }).format(new Date(value));

function WorkshopOrders() {
  const { dir } = useI18n();
  const { state, action, isLoading, isError, refetch } = useQworxState();
  const [showForm, setShowForm] = useState(false);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerAddress, setCustomerAddress] = useState("");
  const [totalAmount, setTotalAmount] = useState("");
  const [depositAmount, setDepositAmount] = useState("0");
  const [salonSelection, setSalonSelection] = useState("");
  const [modelId, setModelId] = useState("");
  const [salonName, setSalonName] = useState("");
  const [typeName, setTypeName] = useState("");
  const [dimensions, setDimensions] = useState("");
  const [priority, setPriority] = useState<"normal" | "urgent">("normal");
  const [quantity, setQuantity] = useState("1");
  const [stageKeys, setStageKeys] = useState<string[]>([]);
  const [assignmentSelections, setAssignmentSelections] = useState<Record<string, string>>({});
  const [producedQuantities, setProducedQuantities] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [copiedId, setCopiedId] = useState("");

  const owner = state?.profile?.role === "workshopOwner";
  const workers = (state?.relations ?? []).flatMap((relation) =>
    relation.profile ? [relation.profile] : [],
  );
  const orders = state?.workshopOrders ?? [];
  const inventory = (state?.inventory ?? []).filter((item) => item.category !== "منتجات جاهزة");
  const models = state?.workshopModels ?? [];
  const salons = state?.workshopSalons ?? [];
  const salonGroups = groupSalonVariants(models, salons).filter(
    (group) => group.variants.length > 0,
  );
  const selectedSalonGroup = salonGroups.find((group) => group.id === salonSelection);
  const selectedModel = models.find((model) => model.id === modelId);
  const activeStages =
    state?.workshopSettings?.find(
      (item) => item.workshopId === state?.workshop?.id,
    )?.stages.filter((stage) => stage.active) ?? defaultWorkshopStages;
  const activeCount = (id: string | null) =>
    state?.activeWorkCounts?.find(
      (item) => item.workerId === id && item.workshopId === state?.workshop?.id,
    )?.count ?? 0;
  const remaining = Math.max(0, Number(totalAmount || 0) - Number(depositAmount || 0));
  const resetForm = () => {
    setCustomerName("");
    setCustomerPhone("");
    setCustomerAddress("");
    setTotalAmount("");
    setDepositAmount("0");
    setSalonSelection("");
    setModelId("");
    setSalonName("");
    setTypeName("");
    setDimensions("");
    setPriority("normal");
    setQuantity("1");
    setStageKeys([]);
  };
  const changeSalon = (value: string) => {
    setSalonSelection(value);
    setModelId("");
    setTypeName("");
    setDimensions("");
    const group = salonGroups.find((entry) => entry.id === value);
    setSalonName(group?.name ?? "");
  };
  const applyModel = (id: string) => {
    setModelId(id);
    const model = models.find((entry) => entry.id === id);
    if (!model) {
      setSalonName("");
      setTypeName("");
      setDimensions("");
      return;
    }
    const group = salonGroups.find(
      (entry) => entry.id === (model.salonId || model.id),
    );
    setSalonSelection(group?.id ?? "");
    setSalonName(group?.name || model.salonName || model.name || "");
    setTypeName(salonVariantLabel(model));
    setDimensions(savedModelDimensions(model));
  };
  const createOrder = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setNotice("");
    if (!Number.isFinite(Number(quantity)) || Number(quantity) <= 0) {
      setError("أدخل كمية أكبر من صفر.");
      return;
    }
    if (stageKeys.length === 0) {
      setError("اختر مرحلة واحدة على الأقل.");
      return;
    }
    if (!salonName.trim() || !typeName.trim()) {
      setError("اختر صالوناً ونوعه أو اكتب بيانات صالون غير مسجل.");
      return;
    }
    if (Number(depositAmount || 0) > Number(totalAmount || 0)) {
      setError("لا يمكن أن يتجاوز العربون المبلغ الإجمالي.");
      return;
    }
    try {
      const response = await action.mutateAsync({
        data: {
          action: "createWorkshopOrder",
          data: {
            customerName,
            customerPhone,
            customerAddress,
            totalAmount: Number(totalAmount),
            depositAmount: Number(depositAmount || 0),
            workshopModelId: modelId || null,
            salonName: salonName.trim(),
            typeName: typeName.trim(),
            dimensions: dimensions.trim(),
            quantity: Number(quantity),
            priority,
            stageKeys,
          },
        },
      });
      resetForm();
      setShowForm(false);
      setNotice(
        response.result?.["stockShortage"] === true
          ? "تم إرسال الطلبية للعمال. بعض المواد ناقصة في المخزون."
          : "تم إرسال الطلبية للعمال.",
      );
    } catch {
      setError("تعذر إرسال الطلبية. تحقق من البيانات ومراحل العمل.");
    }
  };
  const assignOrder = async (orderId: string) => {
    const selectedWorkerId = assignmentSelections[orderId];
    if (!selectedWorkerId) return;
    setError("");
    setNotice("");
    try {
      await action.mutateAsync({
        data: { action: "assignWorkshopOrder", data: { orderId, workerId: selectedWorkerId } },
      });
      setNotice("تم إسناد الطلبية للحرفي.");
      setAssignmentSelections((current) => ({ ...current, [orderId]: "" }));
    } catch {
      setError("تعذر إسناد الطلبية؛ ربما حجزها أحد أعضاء الفريق.");
    }
  };
  const advanceOrder = async (order: QworxWorkshopOrder) => {
    const status = order.status === "reserved" ? "inProgress" : "completed";
    const completedQuantity = Number(producedQuantities[order.id] ?? order.quantity ?? 1);
    if (status === "completed" && (!Number.isFinite(completedQuantity) || completedQuantity <= 0)) {
      setError("أدخل كمية منجزة صحيحة قبل إغلاق الطلبية.");
      return;
    }
    setError("");
    setNotice("");
    try {
      await action.mutateAsync({
        data: {
          action: "updateWorkshopOrderStatus",
          data: {
            orderId: order.id,
            status,
            ...(status === "completed" ? { completedQuantity } : {}),
          },
        },
      });
      setNotice("تم تحديث حالة الطلبية.");
    } catch {
      setError("تعذر تحديث الحالة. تحقق من توفر المواد عند بدء التنفيذ.");
    }
  };
  const copyTracking = async (order: QworxWorkshopOrder) => {
    if (!order.trackingToken) return;
    const url = `${window.location.origin}/orders/track/${order.trackingToken}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(order.id);
      window.setTimeout(() => setCopiedId(""), 2200);
    } catch {
      setError("تعذر نسخ الرابط. تحقق من صلاحية المتصفح.");
    }
  };

  return (
      <main
      dir={dir}
      className="mx-auto min-h-[100dvh] max-w-2xl bg-background px-4 pb-14 pt-6 sm:px-6"
    >
      <Link
        to="/management"
        className="inline-flex items-center gap-2 text-sm font-semibold text-muted-foreground"
      >
        <ArrowRight className="size-4 rtl:rotate-180" /> لوحة الإدارة
      </Link>
      <header className="mt-5 flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold tracking-wide text-primary">دفتر الورشة</p>
          <h1 className="mt-1 text-2xl font-extrabold">سجل الطلبيات</h1>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">
            بيانات الزبون ومراحل تنفيذ كل طلبية.
          </p>
        </div>
        {owner && (
          <button
            type="button"
            onClick={() => {
              setShowForm((v) => !v);
              setError("");
              setNotice("");
            }}
            className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl bg-foreground px-3 text-xs font-bold text-background"
            data-testid="button-add-workshop-order"
          >
            <Plus className="size-4" /> طلبية
          </button>
        )}
      </header>
      {owner ? (
        <Link
          to="/sewing"
          search={{ tab: "orders" }}
          data-testid="link-workshop-sewing-orders"
          className="mt-4 flex min-h-11 items-center justify-between rounded-xl border border-border bg-card px-3 text-xs font-bold"
        >
          <span>طلبات الخياطة من الورش المرتبطة</span>
          <ArrowRight className="size-4 text-muted-foreground rtl:rotate-180" />
        </Link>
      ) : null}

      {workers.length > 0 && owner && (
        <section className="mt-5 rounded-2xl border border-border bg-card p-4">
          <h2 className="text-xs font-bold text-muted-foreground">عمل الفريق النشط</h2>
          <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
            {workers.map((worker) => (
              <div key={worker.id} className="min-w-32 rounded-xl bg-surface px-3 py-2.5">
                <p className="truncate text-xs font-bold">{worker.name}</p>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  {activeCount(worker.id)} طلبيات نشطة
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {showForm && owner && (
        <form
          onSubmit={createOrder}
          className="mt-4 space-y-4 rounded-2xl border border-border bg-card p-4 shadow-sm"
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-primary">
                طلبية جديدة
              </p>
              <h2 className="mt-1 font-bold">بيانات واضحة من البداية</h2>
            </div>
            <button
              type="button"
              aria-label="إغلاق النموذج"
              data-testid="button-close-order-form"
              onClick={() => {
                setShowForm(false);
                resetForm();
              }}
              className="rounded-lg p-2 text-muted-foreground"
            >
              <X className="size-4" />
            </button>
          </div>
          <section className="rounded-2xl border border-border bg-background p-4">
            <h3 className="text-sm font-extrabold">الصالون والنوع</h3>
            <label className="mt-3 block text-xs font-semibold text-muted-foreground">
              الصالون
              <select
                value={salonSelection}
                onChange={(event) => changeSalon(event.target.value)}
                className={fieldClass}
                data-testid="select-order-salon"
              >
                <option value="">اختر صالوناً</option>
                {salonGroups.map((group) => (
                  <option key={group.id} value={group.id}>
                    {group.name}
                  </option>
                ))}
                <option value="custom">صالون غير مسجل</option>
              </select>
            </label>
            {salonSelection === "custom" ? (
              <div className="mt-3 grid gap-3">
                <label className="text-xs font-semibold text-muted-foreground">
                  اسم الصالون
                  <Input
                    value={salonName}
                    onChange={(event) => setSalonName(event.target.value)}
                    maxLength={120}
                    className={fieldClass}
                    data-testid="input-order-salon-name"
                  />
                </label>
                <label className="text-xs font-semibold text-muted-foreground">
                  النوع
                  <Input
                    value={typeName}
                    onChange={(event) => setTypeName(event.target.value)}
                    maxLength={120}
                    className={fieldClass}
                    data-testid="input-order-type-name"
                  />
                </label>
              </div>
            ) : selectedSalonGroup ? (
              <label className="mt-3 block text-xs font-semibold text-muted-foreground">
                النوع
                <select
                  value={modelId}
                  onChange={(event) => applyModel(event.target.value)}
                  className={fieldClass}
                  data-testid="select-order-model"
                >
                  <option value="">اختر نوعاً</option>
                  {selectedSalonGroup.variants.map((model) => (
                    <option key={model.id} value={model.id}>
                      {salonVariantLabel(model)}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
            {selectedModel && (
              <p className="mt-3 rounded-xl bg-surface p-3 text-xs font-semibold leading-6">
                {savedModelDimensions(selectedModel)}
              </p>
            )}
            {(salonSelection === "custom" || selectedModel) && (
              <label className="mt-3 block text-xs font-semibold text-muted-foreground">
                المقاسات
                <textarea
                  rows={3}
                  maxLength={2000}
                  value={dimensions}
                  onChange={(event) => setDimensions(event.target.value)}
                  placeholder="اكتب المقاسات أو القطع وأطوالها"
                  className="mt-1 w-full resize-y rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground"
                  data-testid="input-order-dimensions"
                />
              </label>
            )}
          </section>
          <section className="rounded-2xl border border-border bg-background p-4">
            <h3 className="text-sm font-extrabold">تفاصيل الطلب</h3>
            <label className="mt-3 flex min-h-12 items-center justify-between rounded-xl border border-border px-3 text-sm font-semibold">
              الطلبية مستعجلة
              <input
                type="checkbox"
                checked={priority === "urgent"}
                onChange={(event) =>
                  setPriority(event.target.checked ? "urgent" : "normal")
                }
                data-testid="toggle-order-urgent"
              />
            </label>
            <label className="mt-3 block text-xs font-semibold text-muted-foreground">
              الكمية
              <QuantityCounter
                value={quantity}
                min={1}
                step={1}
                unit="قطعة"
                ariaLabel="كمية الطلبية"
                testId="input-order-quantity"
                inputTestId="input-order-quantity"
                className="mt-1"
                onChange={(nextValue) => setQuantity(String(nextValue))}
              />
            </label>
            <fieldset className="mt-4">
              <legend className="text-xs font-bold">المراحل المطلوبة</legend>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {activeStages.map((stage) => (
                  <label
                    key={stage.key}
                    className="flex min-h-11 items-center gap-2 rounded-xl border border-border bg-card px-3 text-xs font-semibold"
                  >
                    <input
                      type="checkbox"
                      checked={stageKeys.includes(stage.key)}
                      onChange={(event) =>
                        setStageKeys((current) =>
                          event.target.checked
                            ? [...current, stage.key]
                            : current.filter((key) => key !== stage.key),
                        )
                      }
                    />
                    {stage.label}
                  </label>
                ))}
              </div>
            </fieldset>
          </section>
          <section className="rounded-2xl border border-border bg-background p-4">
            <h3 className="text-sm font-extrabold">بيانات الزبون — لا تظهر للعمال</h3>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <label className="text-xs font-semibold text-muted-foreground">
                اسم الزبون
                <Input
                  required
                  maxLength={100}
                  value={customerName}
                  onChange={(event) => setCustomerName(event.target.value)}
                  className={fieldClass}
                  data-testid="input-order-customer"
                />
              </label>
              <label className="text-xs font-semibold text-muted-foreground">
                رقم الهاتف
                <PhoneInput
                  maxLength={40}
                  value={customerPhone}
                  onChange={(event) => setCustomerPhone(event.target.value)}
                  className={fieldClass}
                  data-testid="input-order-phone"
                />
              </label>
              <label className="text-xs font-semibold text-muted-foreground sm:col-span-2">
                العنوان مع الولاية
                <Input
                  maxLength={240}
                  value={customerAddress}
                  onChange={(event) => setCustomerAddress(event.target.value)}
                  className={fieldClass}
                  data-testid="input-order-address"
                />
              </label>
              <label className="text-xs font-semibold text-muted-foreground">
                المبلغ الإجمالي (دج)
                <WesternNumericInput
                  required
                  type="number"
                  min="0"
                  step="0.01"
                  value={totalAmount}
                  onChange={(event) => setTotalAmount(event.target.value)}
                  className={fieldClass}
                  data-testid="input-order-total"
                />
              </label>
              <label className="text-xs font-semibold text-muted-foreground">
                العربون (اختياري)
                <WesternNumericInput
                  type="number"
                  min="0"
                  step="0.01"
                  value={depositAmount}
                  onChange={(event) => setDepositAmount(event.target.value)}
                  className={fieldClass}
                  data-testid="input-order-deposit"
                />
              </label>
              <div className="flex items-center justify-between rounded-xl bg-primary/5 px-3 py-2.5 text-xs sm:col-span-2">
                <span className="font-semibold text-muted-foreground">الباقي</span>
                <strong className="text-foreground">{numberLabel(remaining)} دج</strong>
              </div>
            </div>
          </section>
          {error && (
            <p
              role="alert"
              className="text-xs text-destructive"
              data-testid="status-order-form-error"
            >
              {error}
            </p>
          )}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                resetForm();
              }}
              className="rounded-xl border border-border py-3 text-sm font-bold"
              data-testid="button-cancel-order"
            >
              إلغاء
            </button>
            <button
              disabled={action.isPending}
              className="rounded-xl bg-foreground py-3 text-sm font-bold text-background disabled:opacity-50"
              data-testid="button-submit-order"
            >
              {action.isPending ? "جارٍ الإرسال…" : "أرسل للعمال"}
            </button>
          </div>
        </form>
      )}
      {notice && (
        <p
          role="status"
          className="mt-3 rounded-xl bg-emerald-50 px-3 py-2.5 text-xs font-semibold text-emerald-800"
          data-testid="status-order-notice"
        >
          {notice}
        </p>
      )}
      {error && !showForm && (
        <p
          role="alert"
          className="mt-3 rounded-xl bg-destructive/10 px-3 py-2.5 text-xs text-destructive"
        >
          {error}
        </p>
      )}
      <section className="mt-6 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-extrabold">سجل الطلبيات</h2>
          {!isLoading && <span className="text-[11px] text-muted-foreground">تتحدث تلقائياً</span>}
        </div>
        <p className="text-[11px] text-muted-foreground" data-testid="text-workshop-order-counts">
          الكل: {orders.length} · المفتوحة:{" "}
          {orders.filter((order) => isOpenWorkshopOrderStatus(order.status)).length}
        </p>
        {isLoading ? (
          <div className="space-y-3">
            <div className="h-40 animate-pulse rounded-2xl bg-card" />
            <div className="h-32 animate-pulse rounded-2xl bg-card" />
          </div>
        ) : isError ? (
          <div className="rounded-2xl border border-border bg-card p-5 text-center">
            <p className="text-sm font-bold">تعذر تحميل الطلبيات</p>
            <button
              type="button"
              onClick={() => void refetch()}
              className="mt-3 rounded-lg border border-border px-4 py-2 text-xs font-bold"
              data-testid="button-retry-orders"
            >
              إعادة المحاولة
            </button>
          </div>
        ) : orders.length ? (
          orders.map((order) => {
            const assignedWorker = workers.find((worker) => worker.id === order.workerId);
            const events = [...(order.events ?? [])].sort(
              (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
            );
            const orderStageTasks = (order.stageKeys ?? []).map((stageKey, index) => {
              const task = (state?.tasks ?? []).find(
                (entry) =>
                  entry.workshopOrderId === order.id && entry.stage === stageKey,
              );
              const stageLabel =
                activeStages.find((stage) => stage.key === stageKey)?.label ?? stageKey;
              const previousKey = (order.stageKeys ?? [])[index - 1];
              const previousLabel =
                activeStages.find((stage) => stage.key === previousKey)?.label ??
                previousKey;
              const status =
                task?.status === "available"
                  ? "جاهزة"
                  : task?.status === "waiting"
                    ? `بانتظار مرحلة ${previousLabel ?? "سابقة"}`
                    : task?.status === "inProgress"
                      ? "قيد التنفيذ"
                      : task?.status === "completed"
                        ? "منجزة"
                        : "لم تبدأ";
              return { stageKey, stageLabel, status };
            });
            return (
              <article
                key={order.id}
                className="rounded-2xl border border-border bg-card p-4 shadow-sm"
                data-testid={`card-workshop-order-${order.id}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="font-bold">{order.title}</h3>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {order.modelName || "صالون غير محدد"} · {order.shape || "نوع غير محدد"}
                      {!order.stageKeys?.length ? ` · ${order.specialty}` : ""}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold ${statusTone[order.status]}`}
                  >
                    {statusLabels[order.status]}
                    {order.priority === "urgent" && isOpenWorkshopOrderStatus(order.status)
                      ? " · مستعجلة"
                      : ""}
                  </span>
                </div>
                {orderStageTasks.length > 0 && (
                  <ul
                    className="mt-3 space-y-1.5 rounded-xl bg-surface p-3"
                    data-testid={`stages-order-${order.id}`}
                  >
                    {orderStageTasks.map((stage) => (
                      <li
                        key={stage.stageKey}
                        className="flex items-center justify-between gap-3 text-xs"
                      >
                        <span className="font-semibold">{stage.stageLabel}</span>
                        <span className="text-muted-foreground">{stage.status}</span>
                      </li>
                    ))}
                  </ul>
                )}
                <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
                  {!order.stageKeys?.length && (
                    <span className="inline-flex items-center gap-1">
                      <CalendarDays className="size-3.5" /> التسليم: {dateLabel(order.deliveryDate)}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1">
                    <Package className="size-3.5" /> {numberLabel(order.quantity)}{" "}
                    {order.productUnit || "قطعة"}
                  </span>
                  {assignedWorker && (
                    <span className="inline-flex items-center gap-1">
                      <UserRound className="size-3.5" /> {assignedWorker.name}
                    </span>
                  )}
                </div>
                {owner && (
                  <section
                    className="mt-3 rounded-xl bg-surface p-3"
                    data-testid={`details-owner-${order.id}`}
                  >
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-bold">
                        للإدارة فقط · {order.customerName || "الزبون"}
                      </h4>
                      <span className="text-[10px] text-muted-foreground">
                        {order.customerPhone}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      {order.customerAddress || "لا يوجد عنوان"} · الإجمالي{" "}
                      {numberLabel(order.totalAmount || 0)} دج · العربون{" "}
                      {numberLabel(order.depositAmount || 0)} دج · المتبقي{" "}
                      {numberLabel(
                        Number(order.totalAmount || 0) - Number(order.depositAmount || 0),
                      )}{" "}
                      دج · أُنشئت {timestampLabel(order.createdAt)}
                    </p>
                    {order.trackingToken && (
                      <button
                        type="button"
                        onClick={() => void copyTracking(order)}
                        className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-2 text-xs font-bold"
                        data-testid={`button-copy-tracking-${order.id}`}
                      >
                        <Copy className="size-3.5" />
                        {copiedId === order.id ? "تم نسخ رابط التتبع" : "نسخ رابط التتبع للزبون"}
                      </button>
                    )}
                  </section>
                )}
                {(order.shape || order.dimensions) && (
                  <p className="mt-3 text-xs font-semibold text-secondary-foreground">
                    <Sofa className="me-1 inline size-3.5" />
                    {order.shape || "الشكل غير محدد"}
                    {order.dimensions ? ` · ${order.dimensions}` : ""}
                  </p>
                )}
                {!order.stageKeys?.length && order.status === "inProgress" && (
                  <label className="mt-3 block text-xs font-semibold text-muted-foreground">
                    الكمية المنجزة
                    <QuantityCounter
                      value={producedQuantities[order.id] ?? String(order.quantity ?? 1)}
                      min={0}
                      step={1}
                      unit={order.productUnit}
                      ariaLabel={`الكمية المنجزة للطلبية ${order.title}`}
                      testId={`input-produced-${order.id}`}
                      inputTestId={`input-produced-${order.id}`}
                      className="mt-1"
                      onChange={(value) =>
                        setProducedQuantities((current) => ({
                          ...current,
                          [order.id]: String(value),
                        }))
                      }
                    />
                  </label>
                )}
                {order.notes && (
                  <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-secondary-foreground">
                    {order.notes}
                  </p>
                )}
                {!order.stageKeys?.length && (
                <section className="mt-4 border-t border-border pt-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold">المواد المطلوبة</h4>
                    <span className="text-[10px] text-muted-foreground">
                      {order.materials?.length ?? 0} مواد
                    </span>
                  </div>
                  {order.materials?.length ? (
                    <ul className="mt-2 space-y-2">
                      {order.materials.map((material, index) => {
                        const stock = inventory.find(
                          (item) => item.id === material.inventoryItemId,
                        );
                        const available = owner
                          ? Number(stock?.quantity ?? 0)
                          : Number(material.availableQuantity ?? 0);
                        const enough = available >= Number(material.quantity);
                        return (
                          <li
                            key={`${material.inventoryItemId}-${index}`}
                            className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-lg bg-surface px-3 py-2 text-xs"
                          >
                            <span className="font-semibold">
                              {material.itemName}{" "}
                              <span className="font-normal text-muted-foreground">
                                · {numberLabel(material.quantity)}{" "}
                                {inventoryUnitLabel(material.unit)}
                              </span>
                            </span>
                            {owner && (
                              <span
                                className={`text-[10px] font-bold ${material.deducted || enough ? "text-emerald-800" : "text-amber-800"}`}
                              >
                                {material.deducted
                                  ? "تم الصرف"
                                  : stock
                                    ? enough
                                      ? `متوفر ${numberLabel(available)} ${inventoryUnitLabel(material.unit)}`
                                      : `ناقص · المتوفر ${numberLabel(available)} ${inventoryUnitLabel(material.unit)}`
                                    : "غير مرتبط بالمخزون"}
                              </span>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  ) : (
                    <p className="mt-2 text-xs text-muted-foreground">
                      لم تُحدد مواد لهذه الطلبية.
                    </p>
                  )}
                </section>
                )}
                {events.length > 0 && (
                  <details className="mt-3 border-t border-border pt-3">
                    <summary className="cursor-pointer list-none text-xs font-bold">
                      <span className="inline-flex items-center gap-2">
                        <ClipboardList className="size-4 text-muted-foreground" /> سجل التقدم (
                        {events.length})
                      </span>
                    </summary>
                    <ol className="mt-3 space-y-3 border-s-2 border-border ps-3">
                      {events.map((event, index) => (
                        <li key={`${event.createdAt}-${index}`} className="relative">
                          <span className="absolute -start-[17px] top-1 size-2 rounded-full bg-primary" />
                          <p className="text-xs font-bold">
                            {statusLabels[event.status as QworxWorkshopOrder["status"]] ??
                              event.status}
                          </p>
                          <p className="mt-0.5 text-[11px] text-muted-foreground">
                            {event.actorName} · {timestampLabel(event.createdAt)}
                          </p>
                          {event.note && (
                            <p className="mt-1 text-xs leading-5 text-secondary-foreground">
                              {event.note}
                            </p>
                          )}
                        </li>
                      ))}
                    </ol>
                  </details>
                )}
                {owner && !order.stageKeys?.length && order.status === "available" && workers.length > 0 && (
                  <div className="mt-3 flex gap-2">
                    <select
                      value={assignmentSelections[order.id] ?? ""}
                      onChange={(e) =>
                        setAssignmentSelections((current) => ({
                          ...current,
                          [order.id]: e.target.value,
                        }))
                      }
                      aria-label={`إسناد ${order.title} إلى حرفي`}
                      className="h-10 min-w-0 flex-1 rounded-xl border border-border bg-background px-2 text-xs"
                      data-testid={`select-assign-${order.id}`}
                    >
                      <option value="">اتركها متاحة للحجز</option>
                      {workers.map((worker) => (
                        <option key={worker.id} value={worker.id}>
                          {worker.name} · {activeCount(worker.id)} نشطة
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => void assignOrder(order.id)}
                      disabled={!assignmentSelections[order.id] || action.isPending}
                      className="rounded-xl bg-foreground px-3 text-xs font-bold text-background disabled:opacity-40"
                      data-testid={`button-assign-${order.id}`}
                    >
                      إسناد
                    </button>
                  </div>
                )}
                {owner && !order.stageKeys?.length && (order.status === "reserved" || order.status === "inProgress") && (
                  <button
                    type="button"
                    onClick={() => void advanceOrder(order)}
                    disabled={action.isPending}
                    className="mt-3 w-full rounded-xl border border-border py-2.5 text-xs font-bold disabled:opacity-50"
                    data-testid={`button-advance-${order.id}`}
                  >
                    {order.status === "reserved" ? "بدء التنفيذ" : "تسجيل كمنجزة"}
                  </button>
                )}
              </article>
            );
          })
        ) : (
          <div className="rounded-2xl border border-dashed border-border bg-card px-5 py-10 text-center">
            <ClipboardList className="mx-auto size-8 text-muted-foreground" />
            <p className="mt-3 text-sm font-bold">لا توجد طلبيات بعد</p>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              أضف طلب الزبون ثم حدّد المواصفات واحتياج المواد للفريق.
            </p>
          </div>
        )}
      </section>
    </main>
  );
}
