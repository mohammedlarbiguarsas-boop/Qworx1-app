import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  CalendarDays,
  ClipboardList,
  Copy,
  Minus,
  Package,
  Plus,
  UserRound,
  X,
  Sofa,
  CircleAlert,
} from "lucide-react";
import { useState, type FormEvent } from "react";

import { QuantityCounter } from "@/components/QuantityCounter";
import {
  WorkshopOrderMaterialsEditor,
  type WorkshopOrderMaterialDraft,
} from "@/components/WorkshopOrderMaterialsEditor";
import { PhoneInput, WesternNumericInput } from "@/components/WesternNumericInput";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/lib/i18n";
import {
  inventoryUnitLabel,
  useQworxState,
  type QworxWorkshopMaterialCost,
  type QworxWorkshopModel,
  type QworxWorkshopOrder,
} from "@/lib/qworx";
import {
  normalizeSalonModel,
  suggestedPieces,
} from "@/lib/simple-salon";
import {
  hasOrderSpecialty,
  normalizeLegacyOrderChoices,
  resolveSelectedLabels,
  suggestedPieceShape,
  toggleMultiChoice,
} from "@/lib/workshop-order-selection";
import {
  formatWorkshopOrderDimensions,
  workshopOrderPiecePresets,
  type WorkshopOrderPieceDraft,
} from "@/lib/workshop-order-specifications";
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
const shapeOptions = ["L", "U", "7 مقاعد", "6 مقاعد", "ميتراج", "طقم كامل", "قطعة مفردة", "مستقيم", "زاوية"];
const modelTypeLabels: Record<string, string> = {
  "7-seat": "7 مقاعد",
  "6-seat": "6 مقاعد",
  L: "زاوية L",
  U: "زاوية U",
  seven_seats: "7 مقاعد",
  six_seats: "6 مقاعد",
  corner_l: "زاوية L",
  corner_u: "زاوية U",
  other: "نوع آخر",
};
const specialties = ["تنجيد", "خياطة", "نجارة", "دهان وتلميع", "قص وتفصيل"];
function modelInventoryRequirements(
  model: QworxWorkshopModel,
  inventory: Array<{ id: string; name: string; unit: string; category: string }>,
  costs: QworxWorkshopMaterialCost[],
  multiplier: number,
): WorkshopOrderMaterialDraft[] {
  const normalized = normalizeSalonModel(model, inventory, costs);
  const grouped = new Map<string, WorkshopOrderMaterialDraft>();
  for (const material of normalized.materials) {
    const amount = Number(material.quantity) * Math.max(0, multiplier);
    if (!Number.isFinite(amount) || amount <= 0) continue;
    const key = material.inventoryItemId
      ? `inventory:${material.inventoryItemId}`
      : `free:${material.label.trim().toLocaleLowerCase()}|${material.unit}`;
    const existing = grouped.get(key);
    if (existing) {
      existing.quantity = String(Number(existing.quantity) + amount);
      continue;
    }
    const inventoryItem = inventory.find((item) => item.id === material.inventoryItemId);
    grouped.set(key, {
      id: `model-material-${key}`,
      inventoryItemId: material.inventoryItemId ?? "",
      itemName: material.label,
      category: inventoryItem?.category ?? "مواد أخرى",
      unit: material.unit,
      quantity: String(amount),
    });
  }
  return [...grouped.values()];
}
const uid = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const suggestedOrderPieces = (selectedShapes: string[], seats: number): WorkshopOrderPieceDraft[] =>
  suggestedPieces(suggestedPieceShape(selectedShapes), seats).map((name) => ({
    id: uid(),
    name,
    length: "",
  }));
const numberLabel = (value: string | number) =>
  new Intl.NumberFormat("ar-DZ-u-nu-latn", { maximumFractionDigits: 2 }).format(Number(value) || 0);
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
type StageRouteDraft = {
  destination: "market" | "worker" | "sewing_partner";
  workerId: string;
  partnerWorkshopId: string;
  manualPriceDzd: string;
};
const isSewingStageForOrder = (key: string, label: string) =>
  /sew|stitch|cut|tailor|خياطة|فصالة|تفصيل|قص/i.test(`${key} ${label}`);

function WorkshopOrders() {
  const { dir } = useI18n();
  const { state, action, isLoading, isError, refetch } = useQworxState();
  const [showForm, setShowForm] = useState(false);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerAddress, setCustomerAddress] = useState("");
  const [totalAmount, setTotalAmount] = useState("");
  const [depositAmount, setDepositAmount] = useState("0");
  const [modelId, setModelId] = useState("");
  const [modelName, setModelName] = useState("");
  const [selectedShapes, setSelectedShapes] = useState<string[]>(["مستقيم"]);
  const [customShape, setCustomShape] = useState("");
  const [seatCount, setSeatCount] = useState(7);
  const [orderPieces, setOrderPieces] = useState<WorkshopOrderPieceDraft[]>(() =>
    suggestedOrderPieces(["مستقيم"], 7),
  );
  const [piecesCustomized, setPiecesCustomized] = useState(false);
  const [selectedStageKeys, setSelectedStageKeys] = useState<string[]>([]);
  const [selectedFallbackSpecialties, setSelectedFallbackSpecialties] = useState<string[]>(["تنجيد"]);
  const [customSpecialtySelected, setCustomSpecialtySelected] = useState(false);
  const [customSpecialty, setCustomSpecialty] = useState("");
  const [notes, setNotes] = useState("");
  const [deliveryDate, setDeliveryDate] = useState("");
  const [priority, setPriority] = useState<"normal" | "urgent">("normal");
  const [assignmentMode, setAssignmentMode] = useState<"open" | "direct">("open");
  const [workerId, setWorkerId] = useState("");
  const [stageRouteDrafts, setStageRouteDrafts] = useState<
    Record<string, StageRouteDraft>
  >({});
  const [quantity, setQuantity] = useState("1");
  const [productUnit, setProductUnit] = useState("قطعة");
  const [draftMaterials, setDraftMaterials] = useState<WorkshopOrderMaterialDraft[]>([]);
  const [assignmentSelections, setAssignmentSelections] = useState<Record<string, string>>({});
  const [resendPartners, setResendPartners] = useState<Record<string, string>>({});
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
  const workshopSettings = state?.workshopSettings?.find(
    (item) => item.workshopId === state?.workshop?.id,
  );
  const activeStages = (workshopSettings?.stages ?? [])
    .filter((stage) => stage.active)
    .sort((left, right) => left.position - right.position);
  const selectedStages = activeStages.filter((stage) =>
    selectedStageKeys.includes(stage.key),
  );
  const specialtyOptions = activeStages.length
    ? activeStages.map((stage) => ({ key: stage.key, label: stage.label }))
    : specialties.map((specialty) => ({ key: specialty, label: specialty }));
  const sewingPartners = state?.sewingPartners ?? [];
  const createInitialStageRoutes = () =>
    Object.fromEntries(
      activeStages.map((stage) => {
        const sewingStage = isSewingStageForOrder(stage.key, stage.label);
        const preferredPartner =
          workshopSettings?.defaultSewingPartnerId ??
          (sewingPartners.length === 1 ? sewingPartners[0]?.workshopId : "");
        const destination =
          sewingStage &&
          !workshopSettings?.hasSewingDepartment &&
          sewingPartners.length > 0
            ? "sewing_partner"
            : stage.workMode === "assigned" || stage.workMode === "owner_record"
              ? "worker"
              : "market";
        return [
          stage.key,
          {
            destination: destination as StageRouteDraft["destination"],
            workerId: "",
            partnerWorkshopId:
              destination === "sewing_partner" ? preferredPartner ?? "" : "",
            manualPriceDzd: "",
          },
        ];
      }),
    ) as Record<string, StageRouteDraft>;
  const activeCount = (id: string | null) =>
    state?.activeWorkCounts?.find(
      (item) => item.workerId === id && item.workshopId === state?.workshop?.id,
    )?.count ?? 0;
  const remaining = Math.max(0, Number(totalAmount || 0) - Number(depositAmount || 0));
  const shortages = draftMaterials.filter((material) => {
    if (!material.inventoryItemId) return false;
    const item = inventory.find((entry) => entry.id === material.inventoryItemId);
    return item && Number(item.quantity) < Number(material.quantity || 0);
  });
  const resetForm = () => {
    setCustomerName("");
    setCustomerPhone("");
    setCustomerAddress("");
    setTotalAmount("");
    setDepositAmount("0");
    setModelId("");
    setModelName("");
    setSelectedShapes(["مستقيم"]);
    setCustomShape("");
    setSeatCount(7);
    setOrderPieces(suggestedOrderPieces(["مستقيم"], 7));
    setPiecesCustomized(false);
    setSelectedStageKeys([]);
    setSelectedFallbackSpecialties(["تنجيد"]);
    setCustomSpecialtySelected(false);
    setCustomSpecialty("");
    setNotes("");
    setDeliveryDate("");
    setPriority("normal");
    setAssignmentMode("open");
    setWorkerId("");
    setStageRouteDrafts({});
    setQuantity("1");
    setProductUnit("قطعة");
    setDraftMaterials([]);
  };
  const updateSuggestedOrderPieces = (nextShapes: string[], nextSeats: number) => {
    if (piecesCustomized) return;
    setOrderPieces(suggestedOrderPieces(nextShapes, nextSeats));
  };
  const applyModel = (id: string) => {
    setModelId(id);
    const model = models.find((entry) => entry.id === id);
    if (!model) return;
    setModelName(model.name ?? "");
    const savedType = model.type || ({
      "7-seat": "seven_seats",
      "6-seat": "six_seats",
      L: "corner_l",
      U: "corner_u",
    }[model.sofaType] ?? model.sofaType);
    const modelShape: Record<string, string> = {
      "7-seat": "7 مقاعد",
      "6-seat": "6 مقاعد",
      L: "L",
      U: "U",
      seven_seats: "7 مقاعد",
      six_seats: "6 مقاعد",
      corner_l: "L",
      corner_u: "U",
      other:
        model.typeLabel === "عادي"
          ? "مستقيم"
          : model.typeLabel || model.category || "أخرى",
    };
    const shapeValue = modelShape[savedType] ?? modelShape[model.sofaType] ?? model.sofaType;
    if (shapeOptions.includes(shapeValue)) {
      setSelectedShapes([shapeValue]);
      setCustomShape("");
    } else {
      setSelectedShapes(["أخرى"]);
      setCustomShape(shapeValue);
    }
    const normalized = normalizeSalonModel(model, inventory, state?.materialCosts ?? []);
    setSeatCount(normalized.seatCount);
    setOrderPieces(normalized.pieces.map((piece) => ({
      id: piece.id || uid(),
      name: piece.name,
      length: piece.lengthCm == null ? "" : String(piece.lengthCm),
    })));
    setPiecesCustomized(true);
    setDraftMaterials(
      modelInventoryRequirements(
        model,
        inventory,
        state?.materialCosts ?? [],
        Number(quantity) || 0,
      ),
    );
  };
  const createOrder = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setNotice("");
    const resolvedShapes = resolveSelectedLabels(selectedShapes, "أخرى", customShape);
    const resolvedSpecialties = activeStages.length
      ? [
          ...selectedStages.map((stage) => stage.label),
          ...(customSpecialtySelected && customSpecialty.trim()
            ? [customSpecialty.trim()]
            : []),
        ]
      : resolveSelectedLabels(
          [
            ...selectedFallbackSpecialties,
            ...(customSpecialtySelected ? ["أخرى"] : []),
          ],
          "أخرى",
          customSpecialty,
        );
    if (!resolvedShapes.length) {
      setError("اختر شكلاً واحداً على الأقل.");
      return;
    }
    if (!hasOrderSpecialty(resolvedSpecialties)) {
      setError("اختر تخصصاً واحداً على الأقل.");
      return;
    }
    if (!Number.isFinite(Number(quantity)) || Number(quantity) <= 0) {
      setError("أدخل كمية أكبر من صفر.");
      return;
    }
    if (Number(depositAmount || 0) > Number(totalAmount || 0)) {
      setError("لا يمكن أن يتجاوز العربون المبلغ الإجمالي.");
      return;
    }
    const stageDestinations = selectedStages.map((stage) => {
      const draft = stageRouteDrafts[stage.key];
      return {
        stageKey: stage.key,
        destination:
          draft?.destination ??
          (stage.workMode === "assigned" || stage.workMode === "owner_record"
            ? "worker"
            : "market"),
        ...(draft?.destination === "worker" && draft.workerId
          ? { workerId: draft.workerId }
          : {}),
        ...(draft?.destination === "sewing_partner" && draft.partnerWorkshopId
          ? { partnerWorkshopId: draft.partnerWorkshopId }
          : {}),
        ...(draft?.manualPriceDzd !== "" && draft?.manualPriceDzd !== undefined
          ? { manualPriceDzd: Number(draft.manualPriceDzd) }
          : {}),
      };
    });
    if (
      activeStages.length &&
      stageDestinations.some(
        (route) =>
          (route.destination === "worker" && !("workerId" in route)) ||
          (route.destination === "sewing_partner" && !("partnerWorkshopId" in route)),
      )
    ) {
      setError("اختر العامل أو ورشة الخياطة لكل مرحلة قبل الحفظ.");
      return;
    }
    if (activeStages.length && !Number.isInteger(Number(quantity))) {
      setError("عدد وحدات الطلبية يجب أن يكون عدداً صحيحاً عند توزيع المراحل.");
      return;
    }
    const materials = draftMaterials
      .filter((item) => item.itemName.trim() && Number(item.quantity) > 0)
      .map((draft) => {
        const item = inventory.find((entry) => entry.id === draft.inventoryItemId)!;
        return {
          inventoryItemId: item?.id ?? null,
          itemName: item?.name ?? draft.itemName.trim(),
          category: item?.category ?? (draft.category || "مواد أخرى"),
          unit: item?.unit ?? draft.unit,
          quantity: Number(draft.quantity),
          deducted: false,
        };
      });
    const shapeLabel = resolvedShapes.join("، ");
    const specialtyLabel = resolvedSpecialties.join("، ");
    const orderTitle = modelName.trim() || `${shapeLabel} · ${seatCount} مقاعد`;
    try {
      await action.mutateAsync({
        data: {
          action: "createWorkshopOrder",
          data: {
            customerName,
            customerPhone,
            customerAddress,
            totalAmount: Number(totalAmount),
            depositAmount: Number(depositAmount || 0),
            workshopModelId: modelId || null,
            title: orderTitle,
            modelName,
            shape: shapeLabel,
            shapes: resolvedShapes,
            dimensions: formatWorkshopOrderDimensions(orderPieces),
            quantity: Number(quantity),
            productUnit,
            specialty: specialtyLabel,
            specialties: resolvedSpecialties,
            notes,
            deliveryDate: deliveryDate || null,
            priority,
            assignmentMode,
            ...(assignmentMode === "direct" ? { workerId } : {}),
            ...(activeStages.length ? { stageDestinations } : {}),
            materials,
          },
        },
      });
      resetForm();
      setShowForm(false);
      setNotice("حُفظت الطلبية وأصبحت تفاصيلها متاحة للفريق المحدد.");
    } catch {
      setError("تعذر حفظ الطلبية. تحقق من البيانات وارتباط الحرفي بالورشة.");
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
  const resendSewingStage = async (orderId: string, stageKey: string) => {
    const partnerWorkshopId = resendPartners[`${orderId}:${stageKey}`];
    if (!partnerWorkshopId) return;
    setError("");
    try {
      await action.mutateAsync({
        data: {
          action: "resendSewingOrder",
          data: { sourceOrderId: orderId, stageKey, partnerWorkshopId },
        },
      });
      setNotice("أُعيد إرسال مرحلة الخياطة إلى الورشة المختارة.");
    } catch {
      setError("تعذر إعادة الإرسال. تحقق من ارتباط ورشة الخياطة.");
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
          <h1 className="mt-1 text-2xl font-extrabold">طلبات الإنتاج</h1>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">
            تفاصيل الزبون والتصنيع والتقدم، في سجل واحد.
          </p>
        </div>
        {owner && (
          <button
            type="button"
            onClick={() => {
              const nextOpen = !showForm;
              if (nextOpen) setStageRouteDrafts(createInitialStageRoutes());
              setShowForm(nextOpen);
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
            <div className="mb-4 flex items-center gap-2">
              <span className="flex size-8 items-center justify-center rounded-xl bg-primary/10 text-primary">
                1
              </span>
              <div>
                <h3 className="text-sm font-extrabold">الزبون والحساب</h3>
                <p className="text-[11px] text-muted-foreground">هذه المعلومات للمالك فقط.</p>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-xs font-semibold text-muted-foreground">
                اسم الزبون
                <Input
                  required
                  maxLength={100}
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className={fieldClass}
                  data-testid="input-order-customer"
                />
              </label>
              <label className="text-xs font-semibold text-muted-foreground">
                رقم الهاتف
                <PhoneInput
                  maxLength={40}
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  className={fieldClass}
                  data-testid="input-order-phone"
                />
              </label>
              <label className="text-xs font-semibold text-muted-foreground sm:col-span-2">
                العنوان
                <Input
                  maxLength={180}
                  value={customerAddress}
                  onChange={(e) => setCustomerAddress(e.target.value)}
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
                  onChange={(e) => setTotalAmount(e.target.value)}
                  className={fieldClass}
                  data-testid="input-order-total"
                />
              </label>
              <label className="text-xs font-semibold text-muted-foreground">
                العربون (دج)
                <WesternNumericInput
                  type="number"
                  min="0"
                  step="0.01"
                  value={depositAmount}
                  onChange={(e) => setDepositAmount(e.target.value)}
                  className={fieldClass}
                  data-testid="input-order-deposit"
                />
              </label>
              <div className="sm:col-span-2 flex items-center justify-between rounded-xl bg-primary/5 px-3 py-2.5 text-xs">
                <span className="font-semibold text-muted-foreground">المتبقي</span>
                <strong className="text-foreground">{numberLabel(remaining)} دج</strong>
              </div>
            </div>
          </section>
          <section className="rounded-2xl border border-border bg-background p-4">
            <div className="mb-4 flex items-center gap-2">
              <span className="flex size-8 items-center justify-center rounded-xl bg-primary/10 text-primary">
                2
              </span>
              <div>
                <h3 className="text-sm font-extrabold">مواصفات الإنتاج</h3>
                <p className="text-[11px] text-muted-foreground">
                  اختَر موديل الورشة أو أدخل التفاصيل مباشرة.
                </p>
              </div>
            </div>
            <label className="block text-xs font-semibold text-muted-foreground">
              موديل محفوظ
              <select
                value={modelId}
                onChange={(e) => applyModel(e.target.value)}
                className={fieldClass}
                data-testid="select-order-model"
              >
                <option value="">بدون موديل محفوظ</option>
                {models.map((model) => (
                  <option key={model.id} value={model.id}>
                    {model.name || "بلا اسم"} · {(model.type || model.sofaType) === "other"
                      ? model.typeLabel || model.category || "نوع آخر"
                      : modelTypeLabels[model.type || model.sofaType] ?? model.sofaType}
                  </option>
                ))}
              </select>
            </label>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <label className="text-xs font-semibold text-muted-foreground">
                اسم الموديل
                <input
                  maxLength={100}
                  value={modelName}
                  onChange={(e) => setModelName(e.target.value)}
                  className={fieldClass}
                  data-testid="input-order-model-name"
                />
              </label>
              <fieldset>
                <legend className="text-xs font-semibold text-muted-foreground">الشكل</legend>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {shapeOptions.map((item) => (
                    <button
                      type="button"
                      key={item}
                      aria-pressed={selectedShapes.includes(item)}
                      onClick={() => {
                        const nextShapes = toggleMultiChoice(selectedShapes, item);
                        setSelectedShapes(nextShapes);
                        updateSuggestedOrderPieces(nextShapes, seatCount);
                      }}
                      className={`rounded-full border px-3 py-2 text-xs font-semibold ${selectedShapes.includes(item) ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card"}`}
                      data-testid={`button-shape-${item}`}
                    >
                      {item}
                    </button>
                  ))}
                  <button
                    type="button"
                    aria-pressed={selectedShapes.includes("أخرى")}
                    onClick={() => {
                      const nextShapes = toggleMultiChoice(selectedShapes, "أخرى");
                      setSelectedShapes(nextShapes);
                      updateSuggestedOrderPieces(nextShapes, seatCount);
                    }}
                    className={`rounded-full border px-3 py-2 text-xs font-semibold ${selectedShapes.includes("أخرى") ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card"}`}
                  >
                    أخرى
                  </button>
                </div>
                {selectedShapes.includes("أخرى") && (
                  <input
                    required
                    value={customShape}
                    onChange={(e) => setCustomShape(e.target.value)}
                    placeholder="اكتب الشكل"
                    className={fieldClass}
                    data-testid="input-custom-shape"
                  />
                )}
              </fieldset>
              <div className="sm:col-span-2 rounded-xl border border-border p-3" data-testid="order-dimensions-editor">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h4 className="text-sm font-bold">الأبعاد والقطع</h4>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">أدخل أطوال القطع بالسنتيمتر، ويمكنك تعديلها أو تركها فارغة.</p>
                  </div>
                  <div className="flex items-center gap-2 text-xs font-semibold">
                    عدد المقاعد
                    <QuantityCounter
                      value={seatCount}
                      min={1}
                      max={7}
                      step={1}
                      unit="مقاعد"
                      ariaLabel="عدد المقاعد"
                      testId="counter-order-seats"
                      onChange={(next) => {
                        setSeatCount(next);
                        updateSuggestedOrderPieces(selectedShapes, next);
                      }}
                    />
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {workshopOrderPiecePresets.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => {
                        setPiecesCustomized(true);
                        setOrderPieces((current) => [
                          ...current,
                          { id: uid(), name: preset === "قطعة مخصصة" ? "قطعة جديدة" : preset, length: "" },
                        ]);
                      }}
                      className="min-h-12 rounded-full border border-border bg-surface px-3 text-xs font-bold"
                      data-testid={`button-add-order-piece-${preset}`}
                    >
                      <Plus className="me-1 inline size-3.5" />{preset}
                    </button>
                  ))}
                </div>
                <div className="mt-3 space-y-2">
                  {orderPieces.map((piece, index) => (
                    <div
                      key={piece.id}
                      className="grid grid-cols-[minmax(0,1fr)_minmax(100px,0.7fr)_40px] items-end gap-2 rounded-xl border border-border bg-card p-2"
                      data-testid={`row-order-piece-${index}`}
                    >
                      <label className="text-xs font-semibold text-muted-foreground">
                        اسم القطعة
                        <input
                          value={piece.name}
                          onChange={(event) => {
                            const name = event.currentTarget.value;
                            setPiecesCustomized(true);
                            setOrderPieces((current) => current.map((entry) =>
                              entry.id === piece.id ? { ...entry, name } : entry,
                            ));
                          }}
                          maxLength={50}
                          className="mt-1 h-12 w-full rounded-lg border border-border bg-background px-2 text-sm text-foreground"
                          data-testid={`input-order-piece-name-${index}`}
                        />
                      </label>
                      <label className="text-xs font-semibold text-muted-foreground">
                        الطول · سم
                        <WesternNumericInput
                          value={piece.length}
                          onChange={(event) => {
                            const length = event.currentTarget.value;
                            setPiecesCustomized(true);
                            setOrderPieces((current) => current.map((entry) =>
                              entry.id === piece.id ? { ...entry, length } : entry,
                            ));
                          }}
                          min="1"
                          step="any"
                          className="mt-1 h-12 w-full rounded-lg border border-border bg-background px-2 text-center text-sm tabular-nums text-foreground"
                          data-testid={`input-order-piece-length-${index}`}
                        />
                      </label>
                      <button
                        type="button"
                        aria-label={`حذف ${piece.name}`}
                        onClick={() => {
                          setPiecesCustomized(true);
                          setOrderPieces((current) => current.filter((entry) => entry.id !== piece.id));
                        }}
                        className="mb-0.5 flex size-12 items-center justify-center rounded-lg text-muted-foreground hover:bg-surface"
                        data-testid={`button-remove-order-piece-${index}`}
                      >
                        <Minus className="size-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
              <fieldset>
                <legend className="text-xs font-semibold text-muted-foreground">
                  {activeStages.length ? "التخصصات والمراحل" : "التخصص"}
                </legend>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  {activeStages.length
                    ? "اختر المراحل التي تدخل في هذه الطلبية فقط. لكل مرحلة مختارة مهمة ووجهة مستقلة."
                    : "يمكنك اختيار أكثر من تخصص لهذه الطلبية."}
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {specialtyOptions.map((item) => {
                    const selected = activeStages.length
                      ? selectedStageKeys.includes(item.key)
                      : selectedFallbackSpecialties.includes(item.key);
                    return (
                    <button
                      type="button"
                      key={item.key}
                      aria-pressed={selected}
                      onClick={() => {
                        if (activeStages.length) {
                          setSelectedStageKeys((current) =>
                            toggleMultiChoice(current, item.key),
                          );
                        } else {
                          setSelectedFallbackSpecialties((current) =>
                            toggleMultiChoice(current, item.key),
                          );
                        }
                      }}
                      className={`rounded-full border px-3 py-2 text-xs font-semibold ${selected ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card"}`}
                      data-testid={`button-specialty-${item.key}`}
                    >
                      {item.label}
                    </button>
                    );
                  })}
                  <button
                    type="button"
                    aria-pressed={customSpecialtySelected}
                    onClick={() => setCustomSpecialtySelected((current) => !current)}
                    className={`rounded-full border px-3 py-2 text-xs font-semibold ${customSpecialtySelected ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card"}`}
                  >
                    أخرى
                  </button>
                </div>
                {customSpecialtySelected && (
                  <input
                    required
                    value={customSpecialty}
                    onChange={(e) => setCustomSpecialty(e.target.value)}
                    placeholder="اكتب التخصص"
                    className={fieldClass}
                    data-testid="input-custom-specialty"
                  />
                )}
              </fieldset>
              <label className="text-xs font-semibold text-muted-foreground">
                موعد التسليم
                <input
                  type="date"
                  value={deliveryDate}
                  onChange={(e) => setDeliveryDate(e.target.value)}
                  className={fieldClass}
                  data-testid="input-order-delivery"
                />
              </label>
              <label className="text-xs font-semibold text-muted-foreground">
                الأولوية
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as typeof priority)}
                  className={fieldClass}
                  data-testid="select-order-priority"
                >
                  <option value="normal">عادية</option>
                  <option value="urgent">مستعجلة</option>
                </select>
              </label>
              <label className="text-xs font-semibold text-muted-foreground">
                الكمية
                <QuantityCounter
                  value={quantity}
                  min={0}
                  step={1}
                  unit={productUnit}
                  ariaLabel="كمية الطلبية"
                  testId="input-order-quantity"
                  inputTestId="input-order-quantity"
                  className="mt-1"
                  onChange={(nextValue) => {
                    const nextQuantity = String(nextValue);
                    setQuantity(nextQuantity);
                    const model = models.find((entry) => entry.id === modelId);
                    if (model) {
                      setDraftMaterials(
                          modelInventoryRequirements(
                           model,
                           inventory,
                           state?.materialCosts ?? [],
                          Number(nextQuantity) || 0,
                        ),
                      );
                    }
                  }}
                />
              </label>
              <label className="text-xs font-semibold text-muted-foreground">
                وحدة المنتج
                <input
                  required
                  maxLength={24}
                  value={productUnit}
                  onChange={(e) => setProductUnit(e.target.value)}
                  className={fieldClass}
                  data-testid="input-order-unit"
                />
              </label>
            </div>
            <WorkshopOrderMaterialsEditor materials={draftMaterials} inventory={inventory} onChange={setDraftMaterials} />
            <section>
              {shortages.length > 0 && (
                <p
                  role="status"
                  className="mt-3 flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2 text-xs font-semibold leading-5 text-amber-900"
                  data-testid="status-stock-shortage"
                >
                  <CircleAlert className="mt-0.5 size-4 shrink-0" />
                  بعض المواد أقل من الكمية المطلوبة. راجع المتوفر قبل بدء التنفيذ.
                </p>
              )}
              {draftMaterials.length > 0 && (
                <ul className="mt-3 space-y-1.5">
                {draftMaterials.map((material, index) => {
                    if (!material.inventoryItemId) return null;
                    const item = inventory.find((entry) => entry.id === material.inventoryItemId);
                    if (!item) return null;
                    const short = Number(item.quantity) < Number(material.quantity || 0);
                    return (
                      <li
                        key={`${item.id}-${index}`}
                        className={`flex justify-between gap-2 rounded-lg px-3 py-2 text-[11px] ${short ? "bg-amber-50 text-amber-900" : "bg-surface text-muted-foreground"}`}
                      >
                        <span>
                          {item.name} · مطلوب {numberLabel(material.quantity)}{" "}
                          {inventoryUnitLabel(item.unit)}
                        </span>
                        <span>
                          المتوفر {numberLabel(item.quantity)} {inventoryUnitLabel(item.unit)}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
            <label className="mt-4 block text-xs font-semibold text-muted-foreground">
              ملاحظات التنفيذ · تظهر للحرفيين
              <textarea
                maxLength={500}
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="تفاصيل العمل فقط، دون بيانات الزبون"
                className="mt-1 w-full resize-y rounded-xl border border-border bg-background px-3 py-2.5 text-sm"
                data-testid="input-order-notes"
              />
            </label>
            {activeStages.length ? (
              <fieldset className="mt-4 space-y-3">
                <legend className="text-xs font-bold">وجهة كل مرحلة مختارة</legend>
                <p className="text-[11px] leading-5 text-muted-foreground">
                  المراحل التي لم تخترها لن تُنشئ لها مهاماً في هذه الطلبية.
                </p>
                {selectedStages.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-border p-3 text-xs text-muted-foreground">
                    اختر مرحلة أعلاه، أو اختر «أخرى» فقط لكتابة تخصص دون إنشاء مهمة سوق.
                  </p>
                ) : selectedStages.map((stage) => {
                  const draft = stageRouteDrafts[stage.key] ?? {
                    destination:
                      stage.workMode === "assigned" || stage.workMode === "owner_record"
                        ? "worker"
                        : "market",
                    workerId: "",
                    partnerWorkshopId: "",
                    manualPriceDzd: "",
                  };
                  const modelStagePrice = state?.workshopModelStagePrices?.find(
                    (price) => price.modelId === modelId && price.stageKey === stage.key,
                  );
                  const workshopStagePrice = state?.workshopStagePrices?.find(
                    (price) => price.stageKey === stage.key,
                  );
                  const price = modelStagePrice ?? workshopStagePrice;
                  const sewingStage = isSewingStageForOrder(stage.key, stage.label);
                  return (
                    <div
                      key={stage.key}
                      className="space-y-2 rounded-xl border border-border bg-background p-3"
                      data-testid={`order-stage-route-${stage.key}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <strong className="text-sm">{stage.label}</strong>
                        {price && price.basis !== "manual" ? (
                          <span className="text-[11px] text-muted-foreground">
                            الأجر المحفوظ: {numberLabel(price.priceDzd)} دج
                          </span>
                        ) : null}
                      </div>
                      <label className="block text-xs font-semibold text-muted-foreground">
                        الوجهة
                        <select
                          value={draft.destination}
                          onChange={(event) =>
                            setStageRouteDrafts((current) => ({
                              ...current,
                              [stage.key]: {
                                ...draft,
                                destination: event.target.value as StageRouteDraft["destination"],
                              },
                            }))
                          }
                          className={fieldClass}
                          aria-label={`وجهة مرحلة ${stage.label}`}
                        >
                          <option value="market">سوق ورشتي</option>
                          <option value="worker">عامل محدد</option>
                          {sewingStage ? (
                            <option value="sewing_partner">ورشة خياطة مرتبطة</option>
                          ) : null}
                        </select>
                      </label>
                      {draft.destination === "worker" ? (
                        <label className="block text-xs font-semibold text-muted-foreground">
                          العامل
                          <select
                            value={draft.workerId}
                            onChange={(event) =>
                              setStageRouteDrafts((current) => ({
                                ...current,
                                [stage.key]: { ...draft, workerId: event.target.value },
                              }))
                            }
                            className={fieldClass}
                          >
                            <option value="">اختر عاملاً مرتبطاً</option>
                            {workers.map((worker) => (
                              <option key={worker.id} value={worker.id}>
                                {worker.name}
                              </option>
                            ))}
                          </select>
                        </label>
                      ) : null}
                      {draft.destination === "sewing_partner" ? (
                        <label className="block text-xs font-semibold text-muted-foreground">
                          ورشة الخياطة
                          <select
                            value={draft.partnerWorkshopId}
                            onChange={(event) =>
                              setStageRouteDrafts((current) => ({
                                ...current,
                                [stage.key]: {
                                  ...draft,
                                  partnerWorkshopId: event.target.value,
                                },
                              }))
                            }
                            className={fieldClass}
                          >
                            <option value="">اختر ورشة مرتبطة</option>
                            {sewingPartners.map((partner) => (
                              <option key={partner.workshopId} value={partner.workshopId}>
                                {partner.name}{partner.city ? ` · ${partner.city}` : ""}
                              </option>
                            ))}
                          </select>
                        </label>
                      ) : null}
                      {price?.basis === "manual" &&
                      draft.destination !== "sewing_partner" ? (
                        <label className="block text-xs font-semibold text-muted-foreground">
                          الأجر الذي حدده صاحب الورشة (دج)
                          <WesternNumericInput
                            type="number"
                            min="0"
                            step="0.01"
                            value={draft.manualPriceDzd}
                            onChange={(event) =>
                              setStageRouteDrafts((current) => ({
                                ...current,
                                [stage.key]: {
                                  ...draft,
                                  manualPriceDzd: event.target.value,
                                },
                              }))
                            }
                            className={fieldClass}
                          />
                        </label>
                      ) : null}
                    </div>
                  );
                })}
              </fieldset>
            ) : (
              <>
                <fieldset className="mt-4 space-y-2">
                  <legend className="text-xs font-bold">توزيع الطلبية</legend>
                  <label className="flex items-center gap-2 rounded-xl border border-border p-3 text-xs">
                    <input
                      type="radio"
                      checked={assignmentMode === "open"}
                      onChange={() => {
                        setAssignmentMode("open");
                        setWorkerId("");
                      }}
                    />
                    إتاحتها لحجز حرفي مرتبط
                  </label>
                  <label className="flex items-center gap-2 rounded-xl border border-border p-3 text-xs">
                    <input
                      type="radio"
                      checked={assignmentMode === "direct"}
                      onChange={() => setAssignmentMode("direct")}
                    />
                    إسناد مباشر إلى حرفي
                  </label>
                </fieldset>
                {assignmentMode === "direct" && (
                  <select
                    required
                    value={workerId}
                    onChange={(e) => setWorkerId(e.target.value)}
                    className={fieldClass}
                    data-testid="select-order-worker"
                  >
                    <option value="">اختر حرفياً مرتبطاً</option>
                    {workers.map((worker) => (
                      <option key={worker.id} value={worker.id}>
                        {worker.name} · {activeCount(worker.id)} نشطة
                      </option>
                    ))}
                  </select>
                )}
              </>
            )}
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
              disabled={action.isPending || (assignmentMode === "direct" && !workers.length)}
              className="rounded-xl bg-foreground py-3 text-sm font-bold text-background disabled:opacity-50"
              data-testid="button-submit-order"
            >
              {action.isPending ? "جارٍ الحفظ…" : "حفظ الطلبية"}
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
          <h2 className="text-sm font-extrabold">الطلبيات</h2>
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
            const orderShapeLabel = normalizeLegacyOrderChoices(
              order.shapes,
              order.shape,
            ).join("، ");
            const orderSpecialtyLabel = normalizeLegacyOrderChoices(
              order.specialties,
              order.specialty,
            ).join("، ");
            const events = [...(order.events ?? [])].sort(
              (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
            );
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
                      {order.modelName || "موديل غير محدد"} · {orderSpecialtyLabel}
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
                <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <CalendarDays className="size-3.5" /> التسليم: {dateLabel(order.deliveryDate)}
                  </span>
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
                      دج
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
                {(orderShapeLabel || order.dimensions) && (
                  <p className="mt-3 text-xs font-semibold text-secondary-foreground">
                    <Sofa className="me-1 inline size-3.5" />
                    {orderShapeLabel || "الشكل غير محدد"}
                    {order.dimensions ? ` · ${order.dimensions}` : ""}
                  </p>
                )}
                {order.stageDestinations?.length ? (
                  <section className="mt-3 space-y-2 rounded-xl bg-surface p-3">
                    <h4 className="text-xs font-bold">وجهات مراحل الطلبية</h4>
                    {order.stageDestinations.map((route) => {
                      const stageLabel =
                        workshopSettings?.stages.find((stage) => stage.key === route.stageKey)
                          ?.label ?? route.stageKey;
                      const partnerStatus =
                        route.partnerStatus === "pending"
                          ? "بانتظار قبول ورشة الخياطة"
                          : route.partnerStatus === "accepted"
                            ? "قبلت ورشة الخياطة"
                            : route.partnerStatus === "rejected"
                              ? "رفضت ورشة الخياطة"
                              : "";
                      return (
                        <div
                          key={route.stageKey}
                          className="rounded-lg border border-border bg-card p-2.5 text-[11px]"
                        >
                          <p className="font-bold">
                            {stageLabel} ·{" "}
                            {route.destination === "market"
                              ? "سوق ورشتي"
                              : route.destination === "worker"
                                ? workers.find((item) => item.id === route.workerId)?.name ??
                                  "عامل محدد"
                                : "ورشة خياطة مرتبطة"}
                          </p>
                          {route.destination === "sewing_partner" ? (
                            <p className="mt-1 text-muted-foreground">
                              {partnerStatus}
                              {route.rejectionReason ? ` · السبب: ${route.rejectionReason}` : ""}
                            </p>
                          ) : null}
                          {owner && route.destination === "sewing_partner" &&
                          route.partnerStatus === "rejected" ? (
                            <div className="mt-2 flex gap-2">
                              <select
                                value={resendPartners[`${order.id}:${route.stageKey}`] ?? ""}
                                onChange={(event) =>
                                  setResendPartners((current) => ({
                                    ...current,
                                    [`${order.id}:${route.stageKey}`]: event.target.value,
                                  }))
                                }
                                aria-label={`ورشة بديلة لمرحلة ${stageLabel}`}
                                className="h-10 min-w-0 flex-1 rounded-lg border border-border bg-background px-2 text-xs"
                              >
                                <option value="">اختر ورشة أخرى</option>
                                {sewingPartners
                                  .filter((partner) => partner.workshopId !== route.partnerWorkshopId)
                                  .map((partner) => (
                                  <option key={partner.workshopId} value={partner.workshopId}>
                                    {partner.name}
                                  </option>
                                  ))}
                              </select>
                              <button
                                type="button"
                                onClick={() =>
                                  void resendSewingStage(order.id, route.stageKey)
                                }
                                disabled={
                                  action.isPending ||
                                  !resendPartners[`${order.id}:${route.stageKey}`]
                                }
                                className="min-h-10 rounded-lg bg-foreground px-3 text-xs font-bold text-background disabled:opacity-50"
                              >
                                إعادة الإرسال
                              </button>
                            </div>
                          ) : null}
                        </div>
                      );
                    })}
                  </section>
                ) : null}
                {order.status === "inProgress" && (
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
                {owner &&
                  !order.stageRoutingEnabled &&
                  order.status === "available" &&
                  workers.length > 0 && (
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
                {owner && (order.status === "reserved" || order.status === "inProgress") && (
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
