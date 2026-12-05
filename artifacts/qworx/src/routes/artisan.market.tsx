import { createFileRoute, Link, Navigate } from "@tanstack/react-router";
import { ClipboardList, Clock3, Package, PackageCheck } from "lucide-react";
import { useMemo, useState } from "react";

import { ArtisanNav } from "@/components/ArtisanExperience";
import { WesternNumericInput } from "@/components/WesternNumericInput";
import { useI18n } from "@/lib/i18n";
import {
  inventoryUnitLabel,
  useQworxState,
  type QworxTask,
  type QworxWorkshopOrder,
} from "@/lib/qworx";

export const Route = createFileRoute("/artisan/market")({
  component: LegacyWorkshopMarketRedirect,
});

type ProductionOrder = QworxWorkshopOrder;

const quantityLabel = (value: string | number) =>
  new Intl.NumberFormat("ar-DZ-u-nu-latn", { maximumFractionDigits: 2 }).format(Number(value) || 0);
const sumMoney = (values: number[]) =>
  values.reduce(
    (sumCents, value) => sumCents + Math.round((value + Number.EPSILON) * 100),
    0,
  ) / 100;
const eventDateLabel = (value: string) =>
  new Intl.DateTimeFormat("ar-DZ-u-nu-latn", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Africa/Algiers",
  }).format(new Date(value));

function LegacyWorkshopMarketRedirect() {
  return <Navigate to="/workshop-market" replace />;
}

function formatWorkDate(value?: string | null) {
  if (!value) return "غير محدد";
  return new Intl.DateTimeFormat("ar-DZ-u-nu-latn", {
    dateStyle: "medium",
    timeZone: "Africa/Algiers",
  }).format(new Date(`${value}T12:00:00Z`));
}

export function WorkerMarket() {
  const { dir } = useI18n();
  const { state, action, isLoading } = useQworxState();
  const [warningTask, setWarningTask] = useState<QworxTask | null>(null);
  const [warningClaimUnits, setWarningClaimUnits] = useState(1);
  const [claimUnits, setClaimUnits] = useState<Record<string, string>>({});
  const [producedQuantities, setProducedQuantities] = useState<Record<string, string>>({});
  const [sewingReceiptLengths, setSewingReceiptLengths] = useState<Record<string, string>>({});
  const [selfReportTitle, setSelfReportTitle] = useState("");
  const [selfReportWorkshopId, setSelfReportWorkshopId] = useState("");
  const [selfReportStage, setSelfReportStage] = useState("");
  const [selfReportUnits, setSelfReportUnits] = useState("1");
  const [selfReportPrice, setSelfReportPrice] = useState("");
  const [error, setError] = useState("");
  const isWorkerAccount = state?.profile?.role === "worker";
  const activeTasks = isWorkerAccount
    ? (state?.tasks ?? []).filter((task) => task.status === "inProgress")
    : [];
  const completedTasks = isWorkerAccount
    ? (state?.tasks ?? []).filter((task) => task.status === "completed")
    : [];
  const connectedWorkshops = (state?.relations ?? []).flatMap((relation) =>
    relation.workshop ? [relation.workshop] : [],
  );
  const hasAnyAssignedStages = (state?.relations ?? []).some(
    (relation) => (relation.membership.workshopRoles?.length ?? 0) > 0,
  );
  const availableGroups = useMemo(() => {
    const groups = new Map<string, QworxTask[]>();
    for (const task of state?.availableTasks ?? []) {
      const key = task.batchId ?? task.id;
      groups.set(key, [...(groups.get(key) ?? []), task]);
    }
    return [...groups.entries()].map(([key, rows]) => ({
      key,
      rows: [...rows].sort((left, right) => (left.unitNumber ?? 1) - (right.unitNumber ?? 1)),
      sample: rows[0]!,
    }));
  }, [state?.availableTasks]);
  const selfReportOptions = connectedWorkshops.flatMap((workshop) => {
    const settings = state?.workshopSettings?.find((item) => item.workshopId === workshop.id);
    return (settings?.stages ?? [])
      .filter((stage) => stage.active && stage.workMode === "self_report")
      .map((stage) => ({ workshopId: workshop.id, workshopName: workshop.name, stage }));
  });
  const taskStageLabel = (task: QworxTask) =>
    state?.workshopSettings
      ?.find((settings) => settings.workshopId === task.workshopId)
      ?.stages.find((stage) => stage.key === task.stage)?.label ?? task.stage;
  const workshopOrders = (state?.workshopOrders ?? []) as ProductionOrder[];
  const sewingOrders = state?.sewingOrders ?? [];
  const activeWorkCount = (id: string | null, workshopId?: string) =>
    state?.activeWorkCounts?.find(
      (item) => item.workerId === id && (!workshopId || item.workshopId === workshopId),
    )?.count ?? 0;

  const claim = async (task: QworxTask, units = 1) => {
    setError("");
    try {
      await action.mutateAsync({ data: { action: "claimTask", data: { taskId: task.id, units } } });
      setWarningTask(null);
    } catch {
      setError("تعذر حجز العمل لليوم. ربما حجزه حرفي آخر أو لم يعد حسابك مرتبطاً بالورشة.");
    }
  };

  const submitSelfReport = async () => {
    setError("");
    if (connectedWorkshops.length > 1 && !selfReportWorkshopId) {
      setError("اختر الورشة أولاً.");
      return;
    }
    const option = selfReportOptions.find(
      (item) =>
        (!selfReportWorkshopId || item.workshopId === selfReportWorkshopId) &&
        item.stage.key === selfReportStage,
    );
    const units = Number(selfReportUnits);
    if (!option || !selfReportTitle.trim() || !Number.isSafeInteger(units) || units < 1) {
      setError("أدخل اسم العمل والمرحلة والكمية.");
      return;
    }
    const stagePrice = state?.workshopStagePrices?.find(
      (price) => price.workshopId === option.workshopId && price.stageKey === option.stage.key,
    );
    if ((!stagePrice || stagePrice.basis === "manual") && selfReportPrice === "") {
      setError("أدخل السعر المتفق عليه لهذه المرحلة.");
      return;
    }
    try {
      await action.mutateAsync({
        data: {
          action: "recordOwnTask",
          data: {
            workshopId: option.workshopId,
            title: selfReportTitle.trim(),
            stage: option.stage.key,
            units,
            ...(selfReportPrice !== "" ? { manualPriceDzd: Number(selfReportPrice) } : {}),
          },
        },
      });
      setSelfReportTitle("");
      setSelfReportUnits("1");
      setSelfReportPrice("");
    } catch {
      setError("تعذر تسجيل الإنجاز. تحقق من إعداد المرحلة والسعر.");
    }
  };

  const complete = async (taskId: string) => {
    setError("");
    try {
      await action.mutateAsync({ data: { action: "completeTask", data: { taskId } } });
    } catch {
      setError("تعذر تسجيل الإنجاز. أعد تحميل الصفحة ثم حاول مجدداً.");
    }
  };

  const updateWorkshopOrder = async (
    order: ProductionOrder,
    status: "reserved" | "inProgress" | "completed",
  ) => {
    setError("");
    const completedQuantity = Number(producedQuantities[order.id] ?? order.quantity ?? 1);
    if (status === "completed" && (!Number.isFinite(completedQuantity) || completedQuantity <= 0)) {
      setError("أدخل كمية منجزة صحيحة قبل إغلاق الطلبية.");
      return;
    }
    try {
      if (status === "reserved") {
        await action.mutateAsync({
          data: { action: "bookWorkshopOrder", data: { orderId: order.id } },
        });
      } else {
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
      }
    } catch {
      setError(
        status === "reserved"
          ? "تعذر حجز الطلبية؛ ربما حجزها حرفي آخر."
          : "تعذر تحديث حالة الطلبية. تحقق من كمية الإنجاز وتوفر المواد في مخزون الورشة.",
      );
    }
  };

  const updateSewingOrder = async (orderId: string, currentStatus: string) => {
    setError("");
    try {
      await action.mutateAsync({
        data: {
          action: currentStatus === "available" ? "claimSewingStage" : "completeSewingStage",
          data: { orderId },
        } as never,
      });
    } catch {
      setError("تعذر تحديث مرحلة الخياطة. تحقق من دورك أو أعد تحميل الصفحة.");
    }
  };

  const confirmSewingReceipt = async (orderId: string, defaultLength: string) => {
    setError("");
    try {
      await action.mutateAsync({
        data: {
          action: "confirmSewingReceipt",
          data: {
            orderId,
            receivedFabricLengthMeters: Number(sewingReceiptLengths[orderId] ?? defaultLength),
          },
        } as never,
      });
    } catch {
      setError("تعذر تأكيد الاستلام. تأكد من أن صاحب الورشة منحك هذه الصلاحية.");
    }
  };

  return (
    <>
      <main dir={dir} className="mx-auto min-h-screen max-w-md bg-background px-5 pb-12 pt-10">
        <h1 className="mt-6 text-2xl font-extrabold text-foreground">سوق العمل</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          أعمال اليوم التي أتاحتها الورشة المرتبط بها حسابك.
        </p>
        <Link
          to="/artisan/join"
          data-testid="link-market-join"
          className="mt-4 inline-flex rounded-xl border border-border bg-card px-4 py-2 text-xs font-bold"
        >
          ربط ورشة عبر QR
        </Link>

        {connectedWorkshops.length > 0 && (
          <section aria-label="الورشات المرتبطة" className="mt-4 rounded-2xl bg-card p-4">
            <h2 className="text-xs font-bold text-muted-foreground">ورشاتك المرتبطة</h2>
            <p
              data-testid="text-linked-workshops"
              className="mt-1 text-sm font-semibold text-foreground"
            >
              {connectedWorkshops.map((workshop) => workshop.name).join("، ")}
            </p>
          </section>
        )}

        {error && (
          <p
            role="alert"
            data-testid="status-market-error"
            className="mt-4 text-sm text-destructive"
          >
            {error}
          </p>
        )}

        {isWorkerAccount && connectedWorkshops.length > 0 && (
          <section className="mt-5 space-y-3" aria-label="طلبيات الورشة">
            <header>
              <h2 className="text-lg font-extrabold text-foreground">طلبيات الورشة</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                تظهر هنا الطلبات المخصصة لفريق ورشتك فقط.
              </p>
            </header>
            {!!state?.activeWorkCounts?.length && (
              <div className="rounded-2xl border border-border bg-card p-4">
                <h3 className="text-xs font-bold text-muted-foreground">الطلبيات النشطة للفريق</h3>
                <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
                  {state.activeWorkCounts.map((item) => (
                    <div
                      key={`${item.workshopId}-${item.workerId}`}
                      className="min-w-28 rounded-xl bg-surface px-3 py-2.5"
                    >
                      <p className="truncate text-xs font-bold text-foreground">
                        {item.workerName}
                      </p>
                      <p className="mt-1 text-[10px] text-muted-foreground">
                        {item.count} نشطة · {item.workshopName}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {workshopOrders.length || sewingOrders.length ? (
              <>
                {workshopOrders.map((order) => (
                  <article
                    key={order.id}
                    className="rounded-2xl border border-border bg-card p-4 shadow-sm"
                    data-testid={`card-member-workshop-order-${order.id}`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="font-bold text-foreground">{order.title}</h3>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {order.modelName || order.specialty} · {order.specialty}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold ${order.status === "completed" ? "bg-emerald-50 text-emerald-800" : order.priority === "urgent" ? "bg-orange-50 text-orange-800" : "bg-surface text-secondary-foreground"}`}
                      >
                        {order.status === "available"
                          ? "متاحة"
                          : order.status === "reserved"
                            ? "محجوزة"
                            : order.status === "inProgress"
                              ? "قيد التنفيذ في الورشة"
                              : "منجزة"}
                        {order.priority === "urgent" && order.status !== "completed"
                          ? " · مستعجلة"
                          : ""}
                      </span>
                    </div>
                    <p className="mt-2 text-[11px] text-muted-foreground">
                      {order.workshopName}
                      {order.status === "available"
                        ? ` · لديك ${activeWorkCount(state?.profile?.id ?? null, order.workshopId)} طلبيات نشطة`
                        : ""}
                    </p>
                    <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-secondary-foreground">
                      <Package className="size-3.5" />
                      الكمية المطلوبة: {quantityLabel(order.quantity ?? 1)}{" "}
                      {order.productUnit || "قطعة"}
                    </p>
                    {order.status === "inProgress" && (
                      <label className="mt-3 block text-xs font-semibold text-muted-foreground">
                        الكمية المنجزة
                        <WesternNumericInput
                          type="number"
                          min="0.01"
                          step="0.01"
                          value={producedQuantities[order.id] ?? String(order.quantity ?? 1)}
                          onChange={(event) =>
                            setProducedQuantities((current) => ({
                              ...current,
                              [order.id]: event.target.value,
                            }))
                          }
                          className="mt-1 h-10 w-full rounded-xl border border-border bg-background px-3 text-sm text-foreground"
                          data-testid={`input-member-produced-${order.id}`}
                        />
                      </label>
                    )}
                    {order.status === "completed" && (
                      <p className="mt-2 text-xs font-semibold text-emerald-800">
                        الكمية المضافة للمنتجات الجاهزة:{" "}
                        {quantityLabel(order.producedQuantity ?? order.quantity ?? 1)}{" "}
                        {order.productUnit || "قطعة"}
                      </p>
                    )}
                    {order.notes && (
                      <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-secondary-foreground">
                        {order.notes}
                      </p>
                    )}
                    {order.deliveryDate && (
                      <p className="mt-2 text-xs text-muted-foreground">
                        موعد التسليم: {formatWorkDate(order.deliveryDate)}
                      </p>
                    )}
                    <section className="mt-3 border-t border-border pt-3">
                      <h4 className="inline-flex items-center gap-1.5 text-xs font-bold">
                        <Package className="size-3.5" /> المواد المطلوبة
                      </h4>
                      {order.materials?.length ? (
                        <ul className="mt-2 space-y-1.5">
                          {order.materials.map((material, index) => (
                            <li
                              key={`${material.inventoryItemId}-${index}`}
                              className="flex items-center justify-between gap-2 rounded-lg bg-surface px-3 py-2 text-xs"
                            >
                              <span className="font-semibold">{material.itemName}</span>
                              <span className="shrink-0 text-[11px] text-secondary-foreground">
                                {quantityLabel(material.quantity)}{" "}
                                {inventoryUnitLabel(material.unit)}
                              </span>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="mt-2 text-xs text-muted-foreground">
                          لم تُحدد مواد لهذه الطلبية.
                        </p>
                      )}
                    </section>
                    <details className="mt-3 border-t border-border pt-3">
                      <summary className="cursor-pointer list-none text-xs font-bold">
                        <span className="inline-flex items-center gap-1.5">
                          <ClipboardList className="size-3.5" />
                          سجل تقدم الطلبية ({order.events?.length ?? 0})
                        </span>
                      </summary>
                      {order.events?.length ? (
                        <ol className="mt-3 space-y-3 border-s-2 border-border ps-3">
                          {[...order.events].reverse().map((event, index) => (
                            <li
                              key={event.id || `${event.createdAt}-${index}`}
                              className="relative"
                            >
                              <span className="absolute -start-[17px] top-1 size-2 rounded-full bg-primary" />
                              <p className="text-xs font-bold">
                                {event.status === "available"
                                  ? "متاحة"
                                  : event.status === "reserved"
                                    ? "محجوزة"
                                    : event.status === "inProgress"
                                      ? "قيد التنفيذ في الورشة"
                                      : event.status === "completed"
                                        ? "منجزة"
                                        : event.status}
                              </p>
                              <p className="mt-0.5 text-[11px] text-muted-foreground">
                                {event.actorName} · {eventDateLabel(event.createdAt)}
                              </p>
                              {event.note && (
                                <p className="mt-1 text-xs leading-5 text-secondary-foreground">
                                  {event.note}
                                </p>
                              )}
                            </li>
                          ))}
                        </ol>
                      ) : (
                        <p className="mt-2 text-xs text-muted-foreground">
                          سيظهر سجل التقدم عند تحديث الحالة.
                        </p>
                      )}
                    </details>
                    {order.status === "available" ? (
                      <button
                        type="button"
                        onClick={() => void updateWorkshopOrder(order, "reserved")}
                        disabled={action.isPending}
                        className="mt-3 w-full rounded-xl bg-foreground py-3 text-sm font-bold text-background disabled:opacity-50"
                        data-testid={`button-member-book-order-${order.id}`}
                      >
                        حجز للعمل في الورشة
                      </button>
                    ) : order.workerId === state?.profile?.id && order.status === "reserved" ? (
                      <button
                        type="button"
                        onClick={() => void updateWorkshopOrder(order, "inProgress")}
                        disabled={action.isPending}
                        className="mt-3 w-full rounded-xl border border-border py-3 text-sm font-bold disabled:opacity-50"
                        data-testid={`button-member-start-order-${order.id}`}
                      >
                        بدء التنفيذ في الورشة
                      </button>
                    ) : order.workerId === state?.profile?.id && order.status === "inProgress" ? (
                      <button
                        type="button"
                        onClick={() => void updateWorkshopOrder(order, "completed")}
                        disabled={action.isPending}
                        className="mt-3 w-full rounded-xl bg-emerald-700 py-3 text-sm font-bold text-white disabled:opacity-50"
                        data-testid={`button-member-complete-order-${order.id}`}
                      >
                        تسجيل الطلبية كمنجزة
                      </button>
                    ) : order.workerId === state?.profile?.id ? (
                      <p className="mt-3 text-xs font-semibold text-emerald-800">
                        أنجزت هذه الطلبية.
                      </p>
                    ) : null}
                  </article>
                ))}
                {sewingOrders.map((order) => {
                  const canConfirmReceipt = (state?.relations ?? []).some(
                    (relation) =>
                      relation.workshop?.id === order.workshopId &&
                      relation.membership.canConfirmSewingReceipt,
                  );
                  const sewingStatusLabel =
                    order.status === "awaitingAcceptance"
                      ? "بانتظار موافقة الورشة"
                      : order.status === "awaitingFabric"
                        ? "بانتظار استلام القماش"
                        : order.status === "available"
                          ? "جاهزة للحجز"
                          : order.status === "reserved"
                            ? "قيد التنفيذ"
                            : "منجزة";
                  return (
                    <article
                      key={`sewing-${order.id}`}
                      className="space-y-3 rounded-2xl border border-border bg-card p-4 shadow-sm"
                      data-testid={`card-sewing-order-${order.id}`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className="font-bold text-foreground">{order.title}</h3>
                          <p className="mt-1 text-xs text-muted-foreground">
                            {order.workshopName} · {order.modelName}
                          </p>
                        </div>
                        <span className="shrink-0 rounded-full bg-surface px-2.5 py-1 text-[10px] font-bold">
                          {sewingStatusLabel} ·{" "}
                          {order.currentStage === "cutting"
                            ? "التفصيل"
                            : order.currentStage === "padding"
                              ? "التبناج / البلاّكاج"
                              : order.currentStage === "sewing"
                                ? "الخياطة"
                                : "جاهز"}
                        </span>
                      </div>
                      <p className="text-xs leading-5 text-secondary-foreground">
                        {order.shape || "الشكل غير محدد"} · {order.dimensions || "المقاس غير محدد"}{" "}
                        · {quantityLabel(order.quantity)} قطعة
                      </p>
                      {order.notes ? (
                        <p className="rounded-xl bg-surface p-3 text-xs leading-5">{order.notes}</p>
                      ) : null}
                      <p className="text-[11px] text-muted-foreground">
                        التسليم: {formatWorkDate(order.deliveryDate)}
                      </p>
                      {canConfirmReceipt &&
                      !order.receivedAt &&
                      ["awaitingAcceptance", "awaitingFabric", "available"].includes(
                        order.status,
                      ) ? (
                        <div className="flex items-end gap-2 border-t border-border pt-3">
                          <label className="min-w-0 flex-1 text-[10px] font-semibold text-muted-foreground">
                            القماش المستلم (متر)
                            <WesternNumericInput
                              value={sewingReceiptLengths[order.id] ?? order.fabricLengthMeters}
                              onChange={(event) =>
                                setSewingReceiptLengths((current) => ({
                                  ...current,
                                  [order.id]: event.target.value,
                                }))
                              }
                              type="number"
                              min="0"
                              step="0.01"
                              className="mt-1 h-10 w-full rounded-lg border border-border bg-background px-2 text-xs"
                            />
                          </label>
                          <button
                            type="button"
                            onClick={() =>
                              void confirmSewingReceipt(order.id, order.fabricLengthMeters)
                            }
                            disabled={action.isPending}
                            className="min-h-10 shrink-0 rounded-lg bg-surface px-3 text-[10px] font-bold disabled:opacity-50"
                          >
                            تأكيد الاستلام
                          </button>
                        </div>
                      ) : canConfirmReceipt && order.receivedAt ? (
                        <p className="rounded-lg bg-emerald-50 px-3 py-2 text-[10px] font-semibold text-emerald-800">
                          تم تأكيد استلام {quantityLabel(order.receivedFabricLengthMeters ?? "0")}{" "}
                          متر.
                        </p>
                      ) : null}
                      {order.status === "available" ? (
                        <button
                          type="button"
                          onClick={() => void updateSewingOrder(order.id, "available")}
                          disabled={action.isPending}
                          className="w-full rounded-xl bg-foreground py-3 text-sm font-bold text-background disabled:opacity-50"
                        >
                          حجز مرحلة{" "}
                          {order.currentStage === "cutting"
                            ? "التفصيل"
                            : order.currentStage === "padding"
                              ? "التبناج"
                              : "الخياطة"}
                        </button>
                      ) : order.workerId === state?.profile?.id && order.status === "reserved" ? (
                        <button
                          type="button"
                          onClick={() => void updateSewingOrder(order.id, "reserved")}
                          disabled={action.isPending}
                          className="w-full rounded-xl bg-emerald-700 py-3 text-sm font-bold text-white disabled:opacity-50"
                        >
                          تم{" "}
                          {order.currentStage === "cutting"
                            ? "التفصيل"
                            : order.currentStage === "padding"
                              ? "التبناج"
                              : "الخياطة"}
                        </button>
                      ) : order.status === "completed" ? (
                        <p className="text-xs font-bold text-emerald-800">
                          اكتملت الخياطة وأصبحت جاهزة للاستلام.
                        </p>
                      ) : order.status === "awaitingAcceptance" ? (
                        <p className="text-xs text-muted-foreground">
                          تنتظر الطلبية موافقة صاحب ورشة الخياطة.
                        </p>
                      ) : order.status === "awaitingFabric" ? (
                        <p className="text-xs text-muted-foreground">
                          قُبلت الطلبية، ويبدأ التفصيل بعد تأكيد استلام القماش.
                        </p>
                      ) : (
                        <p className="text-xs text-muted-foreground">حجزها عامل آخر في الفريق.</p>
                      )}
                    </article>
                  );
                })}
              </>
            ) : (
              <p className="rounded-2xl bg-card p-4 text-sm text-muted-foreground">
                لا توجد طلبيات متاحة أو مسندة إليك حالياً.
              </p>
            )}
          </section>
        )}

        {!isLoading && !isWorkerAccount ? (
          <section className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
            <h2 className="font-bold">السوق مخصص لحساب الحرفي</h2>
            <p className="mt-1">
              لا تظهر أعمال الورشة إلا بعد تسجيل الدخول بحساب حرفي والانضمام عبر رمز QR صالح.
            </p>
          </section>
        ) : (
          <>
            {!isLoading && !connectedWorkshops.length && (
              <section className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
                <h2 className="font-bold">اربط حسابك بورشة أولاً</h2>
                <p className="mt-1">لا يمكن مشاهدة الأعمال أو حجزها قبل قبول دعوة QR صالحة.</p>
              </section>
            )}

            {isWorkerAccount && selfReportOptions.length > 0 && (
              <section className="mt-5 rounded-2xl border border-border bg-card p-4">
                <h2 className="font-extrabold">تسجيل عمل منجز</h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  سجّل العمل بعد إتمامه في مرحلة تسمح بالتصريح الذاتي.
                </p>
                <input
                  value={selfReportTitle}
                  onChange={(event) => setSelfReportTitle(event.target.value)}
                  placeholder="اسم العمل"
                  className="mt-3 h-11 w-full rounded-lg border border-border bg-background px-3 text-sm"
                />
                {connectedWorkshops.length > 1 && (
                  <select
                    value={selfReportWorkshopId}
                    onChange={(event) => {
                      setSelfReportWorkshopId(event.target.value);
                      setSelfReportStage("");
                    }}
                    className="mt-2 h-11 w-full rounded-lg border border-border bg-background px-3 text-sm"
                  >
                    <option value="">اختر الورشة</option>
                    {connectedWorkshops.map((workshop) => (
                      <option key={workshop.id} value={workshop.id}>
                        {workshop.name}
                      </option>
                    ))}
                  </select>
                )}
                <select
                  value={selfReportStage}
                  onChange={(event) => setSelfReportStage(event.target.value)}
                  className="mt-2 h-11 w-full rounded-lg border border-border bg-background px-3 text-sm"
                >
                  <option value="">اختر المرحلة</option>
                  {selfReportOptions
                    .filter(
                      (item) => !selfReportWorkshopId || item.workshopId === selfReportWorkshopId,
                    )
                    .map((item) => (
                      <option key={`${item.workshopId}-${item.stage.key}`} value={item.stage.key}>
                        {item.stage.label} · {item.workshopName}
                      </option>
                    ))}
                </select>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <WesternNumericInput
                    type="text"
                    inputMode="numeric"
                    min="1"
                    value={selfReportUnits}
                    onChange={(event) => setSelfReportUnits(event.target.value)}
                    aria-label="عدد القطع المنجزة"
                    placeholder="عدد القطع"
                    className="h-11 rounded-lg border border-border bg-background px-3 text-sm"
                  />
                  <WesternNumericInput
                    type="text"
                    inputMode="decimal"
                    min="0"
                    step="any"
                    value={selfReportPrice}
                    onChange={(event) => setSelfReportPrice(event.target.value)}
                    aria-label="سعر يدوي اختياري"
                    placeholder="سعر يدوي دج"
                    className="h-11 rounded-lg border border-border bg-background px-3 text-sm"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => void submitSelfReport()}
                  disabled={action.isPending}
                  className="mt-3 min-h-11 w-full rounded-xl bg-foreground text-sm font-bold text-background disabled:opacity-50"
                >
                  تسجيل الإنجاز
                </button>
              </section>
            )}

            <section className="mt-5 space-y-3">
              {isLoading ? (
                <p className="text-sm text-muted-foreground">جارٍ التحميل…</p>
              ) : availableGroups.length ? (
                availableGroups.map(({ key, rows, sample: task }) => {
                  if (task.orderSummary) {
                    const requestedUnits = 1;
                    return (
                      <article
                        key={key}
                        data-testid={`card-available-task-${task.id}`}
                        className="rounded-2xl bg-card p-4 shadow-sm"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <h2 className="font-bold text-foreground">
                              {task.orderSummary.salonName} · {task.orderSummary.typeName}
                            </h2>
                            <p className="mt-1 text-xs text-muted-foreground">
                              مرحلتك: {taskStageLabel(task)}
                            </p>
                          </div>
                          <span className="shrink-0 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-800">
                            {task.status === "waiting"
                              ? `بانتظار مرحلة ${task.orderSummary.waitingForStage ?? "سابقة"}`
                              : "جاهزة"}
                          </span>
                        </div>
                        {task.orderSummary.dimensions && (
                          <p className="mt-2 whitespace-pre-wrap text-xs leading-5 text-secondary-foreground">
                            {task.orderSummary.dimensions}
                          </p>
                        )}
                        {task.orderSummary.priority === "urgent" && (
                          <p className="mt-2 text-xs font-bold text-amber-800">
                            طلبية مستعجلة
                          </p>
                        )}
                        {task.status === "available" && (
                          <button
                            type="button"
                            onClick={() => {
                              if (activeTasks.length) {
                                setWarningClaimUnits(requestedUnits);
                                setWarningTask(task);
                              } else {
                                void claim(task, requestedUnits);
                              }
                            }}
                            disabled={
                              action.isPending ||
                              !isWorkerAccount ||
                              !connectedWorkshops.length
                            }
                            data-testid={`button-book-task-${task.id}`}
                            className="mt-3 min-h-11 w-full rounded-xl bg-foreground py-3 text-sm font-bold text-background disabled:opacity-50"
                          >
                            احجز المرحلة
                          </button>
                        )}
                      </article>
                    );
                  }
                  const requestedUnits = Math.min(
                    rows.length,
                    Math.max(1, Number(claimUnits[key] ?? 1) || 1),
                  );
                  const requestedPay = rows
                    .slice(0, requestedUnits)
                    .map((row) => row.payDzd ?? 0);
                  const selectedPay = sumMoney(requestedPay);
                  const fullPay = sumMoney(rows.map((row) => row.payDzd ?? 0));
                  return (
                    <article
                      key={key}
                      data-testid={`card-available-task-${task.id}`}
                      className="rounded-2xl bg-card p-4 shadow-sm"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h2 className="font-bold text-foreground">{task.title}</h2>
                          <p className="mt-1 text-xs text-muted-foreground">
                            {taskStageLabel(task)} · {rows.length} قطعة متاحة
                          </p>
                        </div>
                        <span className="shrink-0 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-800">
                          متاح اليوم
                        </span>
                      </div>
                      <p className="mt-2 text-xs text-muted-foreground">
                        {task.pricingBasis === "unit"
                          ? `الأجر لكل قطعة: ${quantityLabel(task.payDzd ?? 0)} دج`
                          : `إجمالي الأجر عند أخذ الكل: ${quantityLabel(fullPay)} دج`}
                      </p>
                      <label className="mt-3 block text-xs font-bold text-muted-foreground">
                        عدد القطع التي تريد حجزها
                        <WesternNumericInput
                          type="text"
                          inputMode="numeric"
                          min="1"
                          max={rows.length}
                          value={claimUnits[key] ?? "1"}
                          onChange={(event) =>
                            setClaimUnits((previous) => ({
                              ...previous,
                              [key]: event.target.value,
                            }))
                          }
                          className="mt-1 h-11 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground"
                        />
                      </label>
                      <p className="mt-2 text-xs font-bold text-emerald-800">
                        الأجر المحفوظ لهذه الكمية: {quantityLabel(selectedPay)} دج
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          if (activeTasks.length) {
                            setWarningClaimUnits(requestedUnits);
                            setWarningTask(task);
                          } else {
                            void claim(task, requestedUnits);
                          }
                        }}
                        disabled={
                          action.isPending || !isWorkerAccount || !connectedWorkshops.length
                        }
                        data-testid={`button-book-task-${task.id}`}
                        className="mt-3 w-full rounded-xl bg-foreground py-3 text-sm font-bold text-background disabled:opacity-50"
                      >
                        احجز {quantityLabel(requestedUnits)} قطعة
                      </button>
                    </article>
                  );
                })
              ) : (
                <p className="rounded-2xl bg-card p-5 text-center text-sm text-muted-foreground">
                  {connectedWorkshops.length && !hasAnyAssignedStages
                    ? "لم يحدد صاحب الورشة مراحل عملك بعد"
                    : connectedWorkshops.length
                      ? "لا توجد أعمال معتمدة ومتاحة حالياً."
                      : "ستظهر الأعمال بعد ربط الورشة عبر QR."}
                </p>
              )}
            </section>

            {activeTasks.length > 0 && (
              <section className="mt-8 space-y-2">
                <h2 className="font-bold text-foreground">أعمال محجوزة لك</h2>
                {activeTasks.map((task) => (
                  <article
                    key={task.id}
                    data-testid={`card-active-task-${task.id}`}
                    className="flex items-center justify-between gap-3 rounded-2xl bg-card p-4"
                  >
                    <span>
                      <strong className="block text-sm">{task.title}</strong>
                      {task.orderSummary ? (
                        <span className="text-xs text-muted-foreground">
                          مرحلتك: {taskStageLabel(task)} · قيد التنفيذ
                        </span>
                      ) : (
                        <span className="text-xs text-muted-foreground">
                          <Clock3 className="me-1 inline size-3" />
                          موعد الحجز: {formatWorkDate(task.bookedFor)} · {taskStageLabel(task)} ·{" "}
                          {quantityLabel(task.payDzd ?? 0)} دج
                        </span>
                      )}
                      {task.orderSummary && (
                        <span className="mt-1 block whitespace-pre-wrap text-xs text-muted-foreground">
                          {task.orderSummary.dimensions}
                          {task.orderSummary.priority === "urgent" ? " · مستعجلة" : ""}
                        </span>
                      )}
                    </span>
                    <button
                      type="button"
                      onClick={() => void complete(task.id)}
                      disabled={action.isPending}
                      data-testid={`button-complete-task-${task.id}`}
                      className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-emerald-700 px-3 py-2 text-xs font-bold text-white disabled:opacity-50"
                    >
                      <PackageCheck className="size-4" /> تم الإنجاز
                    </button>
                  </article>
                ))}
              </section>
            )}

            {completedTasks.length > 0 && (
              <section className="mt-8 space-y-2">
                <h2 className="font-bold text-foreground">أعمال منجزة</h2>
                {completedTasks.map((task) => (
                  <article
                    key={task.id}
                    data-testid={`card-completed-task-${task.id}`}
                    className="flex items-center justify-between gap-3 rounded-2xl bg-card p-4"
                  >
                    <span>
                      <strong className="block text-sm">{task.title}</strong>
                      {task.orderSummary ? (
                        <span className="text-xs text-muted-foreground">
                          مرحلتك: {taskStageLabel(task)} · منجزة
                        </span>
                      ) : (
                        <span className="text-xs text-muted-foreground">
                          {taskStageLabel(task)} ·{" "}
                          {task.bookedFor ? `حجز ${formatWorkDate(task.bookedFor)}` : "مكتمل"}
                          {" · "}
                          {quantityLabel(task.payDzd ?? 0)} دج
                        </span>
                      )}
                      {task.orderSummary && (
                        <span className="mt-1 block whitespace-pre-wrap text-xs text-muted-foreground">
                          {task.orderSummary.dimensions}
                          {task.orderSummary.priority === "urgent" ? " · مستعجلة" : ""}
                        </span>
                      )}
                    </span>
                    <span className="shrink-0 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-800">
                      منجز
                    </span>
                  </article>
                ))}
              </section>
            )}
          </>
        )}

        {warningTask && (
          <div
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-5"
          >
            <section
              data-testid="dialog-confirm-extra-booking"
              className="w-full max-w-sm rounded-2xl bg-card p-5 shadow-xl"
            >
              <h2 className="text-lg font-extrabold">تأكيد حجز إضافي</h2>
              <p className="mt-2 text-sm text-muted-foreground">
                لديك {activeTasks.length} عمل قيد الإنجاز:{" "}
                {activeTasks.map((task) => task.title).join("، ")}. يمكنك حجز عمل آخر لليوم.
              </p>
              <div className="mt-5 flex gap-2">
                <button
                  type="button"
                  onClick={() => setWarningTask(null)}
                  data-testid="button-cancel-extra-booking"
                  className="flex-1 rounded-xl border border-border py-3 text-sm font-bold"
                >
                  إلغاء
                </button>
                <button
                  type="button"
                  disabled={action.isPending}
                  onClick={() => void claim(warningTask, warningClaimUnits)}
                  data-testid="button-confirm-extra-booking"
                  className="flex-1 rounded-xl bg-foreground py-3 text-sm font-bold text-background disabled:opacity-50"
                >
                  احجز على مسؤوليتي
                </button>
              </div>
            </section>
          </div>
        )}
      </main>
      <ArtisanNav active="market" />
    </>
  );
}
