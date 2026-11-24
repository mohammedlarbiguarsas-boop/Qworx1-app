import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, CalendarDays, ClipboardList, Package, Plus, UserRound, X } from "lucide-react";
import { useState, type FormEvent } from "react";

import { useI18n } from "@/lib/i18n";
import { useQworxState, type QworxWorkshopOrder } from "@/lib/qworx";

export const Route = createFileRoute("/management/orders")({ component: WorkshopOrders });

type Material = {
  inventoryItemId: string | null;
  itemName: string;
  category: string;
  unit: string;
  quantity: number;
  deducted: boolean;
};
type OrderEvent = {
  actorId: string;
  actorName: string;
  status: string;
  note: string;
  createdAt: string;
};
type ProductionOrder = QworxWorkshopOrder & {
  quantity?: number;
  productUnit?: string;
  producedQuantity?: string | number | null;
  materials?: Material[];
  events?: OrderEvent[];
};
type DraftMaterial = { inventoryItemId: string; quantity: string };

const sourceLabels: Record<QworxWorkshopOrder["source"], string> = {
  facebook: "فيسبوك",
  instagram: "إنستغرام",
  tiktok: "تيك توك",
  direct: "مباشر",
};
const statusLabels: Record<QworxWorkshopOrder["status"], string> = {
  available: "متاحة",
  reserved: "محجوزة",
  inProgress: "قيد التنفيذ في الورشة",
  completed: "منجزة",
};
const fieldClass =
  "mt-1 h-11 w-full rounded-xl border border-border bg-background px-3 text-sm text-foreground";
const statusTone: Record<QworxWorkshopOrder["status"], string> = {
  available: "bg-surface text-secondary-foreground",
  reserved: "bg-amber-50 text-amber-900",
  inProgress: "bg-sky-50 text-sky-900",
  completed: "bg-emerald-50 text-emerald-800",
};

function dateLabel(value?: string | null) {
  if (!value) return "غير محدد";
  return new Intl.DateTimeFormat("ar-DZ", {
    dateStyle: "medium",
    timeZone: "Africa/Algiers",
  }).format(new Date(`${value}T12:00:00Z`));
}
function timestampLabel(value: string) {
  return new Intl.DateTimeFormat("ar-DZ", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Africa/Algiers",
  }).format(new Date(value));
}
function numberLabel(value: string | number) {
  return new Intl.NumberFormat("ar-DZ", { maximumFractionDigits: 2 }).format(Number(value) || 0);
}

function WorkshopOrders() {
  const { dir } = useI18n();
  const { state, action, isLoading, isError, refetch } = useQworxState();
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState("");
  const [source, setSource] = useState<QworxWorkshopOrder["source"]>("direct");
  const [specialty, setSpecialty] = useState("تنجيد");
  const [notes, setNotes] = useState("");
  const [deliveryDate, setDeliveryDate] = useState("");
  const [priority, setPriority] = useState<QworxWorkshopOrder["priority"]>("normal");
  const [assignmentMode, setAssignmentMode] = useState<"open" | "direct">("open");
  const [workerId, setWorkerId] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [productUnit, setProductUnit] = useState("قطعة");
  const [draftMaterials, setDraftMaterials] = useState<DraftMaterial[]>([]);
  const [producedQuantities, setProducedQuantities] = useState<Record<string, string>>({});
  const [assignmentSelections, setAssignmentSelections] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const workers = (state?.relations ?? []).flatMap((relation) =>
    relation.profile ? [relation.profile] : [],
  );
  const orders = (state?.workshopOrders ?? []) as ProductionOrder[];
  const inventory = state?.inventory ?? [];
  const inputInventory = inventory.filter((item) => item.category !== "منتجات جاهزة");
  const activeCount = (id: string | null) =>
    state?.activeWorkCounts?.find(
      (item) => item.workerId === id && item.workshopId === state?.workshop?.id,
    )?.count ?? 0;
  const owner = state?.profile?.role === "workshopOwner";

  const resetForm = () => {
    setTitle("");
    setSource("direct");
    setSpecialty("تنجيد");
    setNotes("");
    setDeliveryDate("");
    setPriority("normal");
    setAssignmentMode("open");
    setWorkerId("");
    setQuantity("1");
    setProductUnit("قطعة");
    setDraftMaterials([]);
  };
  const createOrder = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setNotice("");
    const materials = draftMaterials
      .filter((item) => item.inventoryItemId && Number(item.quantity) > 0)
      .map((draft) => {
        const item = inventory.find((entry) => entry.id === draft.inventoryItemId)!;
        return {
          inventoryItemId: item.id,
          itemName: item.name,
          category: item.category,
          unit: item.unit,
          quantity: Number(draft.quantity),
          deducted: false,
        };
      });
    try {
      await action.mutateAsync({
        data: {
          action: "createWorkshopOrder",
          data: {
            title,
            source,
            specialty,
            notes,
            deliveryDate: deliveryDate || null,
            priority,
            assignmentMode,
            quantity: Number(quantity),
            productUnit,
            materials,
            ...(assignmentMode === "direct" ? { workerId } : {}),
          },
        },
      });
      resetForm();
      setShowForm(false);
      setNotice("تم حفظ الطلبية وإتاحتها للفريق المحدد.");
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
  const advanceOrder = async (order: ProductionOrder) => {
    const status = order.status === "reserved" ? "inProgress" : "completed";
    const completedQuantity = Number(
      producedQuantities[order.id] ?? order.quantity ?? 1,
    );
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
    } catch {
      setError("تعذر تحديث الحالة. عند بدء التنفيذ، تحقق من توفر المواد في مخزون الورشة.");
    }
  };

  return (
    <main
      dir={dir}
      className="mx-auto min-h-[100dvh] max-w-2xl bg-background px-4 pb-12 pt-7 sm:px-6"
    >
      <Link
        to="/management"
        className="inline-flex items-center gap-2 text-sm font-semibold text-muted-foreground"
      >
        <ArrowRight className="size-4 rtl:rotate-180" /> لوحة الإدارة
      </Link>
      <header className="mt-5 flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold tracking-wide text-primary">الإنتاج اليومي</p>
          <h1 className="mt-1 text-2xl font-extrabold text-foreground">طلبات وسوق عمل الورشة</h1>
          <p className="mt-1 max-w-lg text-sm leading-6 text-muted-foreground">
            الكمية، المواد المطلوبة، وحالة كل طلبية في مكان واحد.
          </p>
        </div>
        {owner && (
          <button
            type="button"
            onClick={() => {
              setShowForm((value) => !value);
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

      {workers.length > 0 && (
        <section className="mt-5 rounded-2xl border border-border bg-card p-4">
          <h2 className="text-xs font-bold text-muted-foreground">توزيع العمل النشط</h2>
          <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
            {workers.map((worker) => (
              <div key={worker.id} className="min-w-32 rounded-xl bg-surface px-3 py-2.5">
                <p className="truncate text-xs font-bold text-foreground">{worker.name}</p>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  {activeCount(worker.id)} طلبية نشطة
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
            <h2 className="font-bold text-foreground">إضافة طلبية جديدة</h2>
            <button
              type="button"
              aria-label="إغلاق النموذج"
              onClick={() => {
                setShowForm(false);
                resetForm();
              }}
              className="rounded-lg p-2 text-muted-foreground"
            >
              <X className="size-4" />
            </button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs font-semibold text-muted-foreground sm:col-span-2">
              عنوان الطلبية
              <input
                required
                maxLength={140}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="اسم الموديل أو طلب الزبون"
                className={fieldClass}
              />
            </label>
            <label className="text-xs font-semibold text-muted-foreground">
              مصدر الطلب
              <select
                value={source}
                onChange={(e) => setSource(e.target.value as typeof source)}
                className={fieldClass}
              >
                <option value="facebook">فيسبوك</option>
                <option value="instagram">إنستغرام</option>
                <option value="tiktok">تيك توك</option>
                <option value="direct">مباشر</option>
              </select>
            </label>
            <label className="text-xs font-semibold text-muted-foreground">
              التخصص
              <input
                required
                maxLength={60}
                value={specialty}
                onChange={(e) => setSpecialty(e.target.value)}
                placeholder="تنجيد، خياطة، نجارة"
                className={fieldClass}
              />
            </label>
            <label className="text-xs font-semibold text-muted-foreground">
              موعد التسليم
              <input
                type="date"
                value={deliveryDate}
                onChange={(e) => setDeliveryDate(e.target.value)}
                className={fieldClass}
              />
            </label>
            <label className="text-xs font-semibold text-muted-foreground">
              الأولوية
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as typeof priority)}
                className={fieldClass}
              >
                <option value="normal">عادية</option>
                <option value="urgent">مستعجلة</option>
              </select>
            </label>
            <label className="text-xs font-semibold text-muted-foreground">
              الكمية المطلوبة
              <input
                required
                type="number"
                min="0.01"
                step="0.01"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className={fieldClass}
              />
            </label>
            <label className="text-xs font-semibold text-muted-foreground">
              وحدة المنتج
              <input
                required
                maxLength={24}
                value={productUnit}
                onChange={(e) => setProductUnit(e.target.value)}
                placeholder="قطعة"
                className={fieldClass}
              />
            </label>
          </div>
          <section className="rounded-xl border border-border p-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold">المواد المطلوبة</h3>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  تظهر حالة الرصيد بعد حفظ الطلبية.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setDraftMaterials((items) => [...items, { inventoryItemId: "", quantity: "" }])
                }
                className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-2 text-xs font-bold"
              >
                <Plus className="size-3.5" /> مادة
              </button>
            </div>
            {!draftMaterials.length ? (
              <p className="mt-3 text-xs text-muted-foreground">لا توجد مواد مضافة.</p>
            ) : (
              <div className="mt-3 space-y-2">
                {draftMaterials.map((material, index) => (
                  <div key={index} className="flex gap-2">
                    <select
                      required
                      value={material.inventoryItemId}
                      onChange={(e) =>
                        setDraftMaterials((items) =>
                          items.map((item, i) =>
                            i === index ? { ...item, inventoryItemId: e.target.value } : item,
                          ),
                        )
                      }
                      className="h-10 min-w-0 flex-1 rounded-lg border border-border bg-background px-2 text-xs"
                    >
                      <option value="">اختر من المخزون</option>
                      {inputInventory.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name} · {item.unit}
                        </option>
                      ))}
                    </select>
                    <input
                      aria-label="كمية المادة"
                      required
                      type="number"
                      min="0.01"
                      step="0.01"
                      placeholder="الكمية"
                      value={material.quantity}
                      onChange={(e) =>
                        setDraftMaterials((items) =>
                          items.map((item, i) =>
                            i === index ? { ...item, quantity: e.target.value } : item,
                          ),
                        )
                      }
                      className="h-10 w-24 rounded-lg border border-border bg-background px-2 text-xs"
                    />
                    <button
                      type="button"
                      aria-label="حذف المادة"
                      onClick={() =>
                        setDraftMaterials((items) => items.filter((_, i) => i !== index))
                      }
                      className="rounded-lg border border-border px-2 text-muted-foreground"
                    >
                      <X className="size-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
          <label className="block text-xs font-semibold text-muted-foreground">
            ملاحظات
            <textarea
              maxLength={500}
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="تفاصيل تنفيذ مفيدة للفريق"
              className="mt-1 w-full resize-y rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground"
            />
          </label>
          <fieldset className="space-y-2">
            <legend className="text-xs font-bold">طريقة توزيع الطلبية</legend>
            <label className="flex items-start gap-2 rounded-xl border border-border p-3 text-xs">
              <input
                type="radio"
                checked={assignmentMode === "open"}
                onChange={() => {
                  setAssignmentMode("open");
                  setWorkerId("");
                }}
                className="mt-0.5"
              />
              <span>
                <strong className="block">إتاحتها لحجز الفريق</strong>
                <span className="text-muted-foreground">يحجزها حرفي مرتبط.</span>
              </span>
            </label>
            <label className="flex items-start gap-2 rounded-xl border border-border p-3 text-xs">
              <input
                type="radio"
                checked={assignmentMode === "direct"}
                onChange={() => setAssignmentMode("direct")}
                className="mt-0.5"
              />
              <span>
                <strong className="block">إسناد مباشر</strong>
                <span className="text-muted-foreground">اختر حرفياً مرتبطاً بالورشة.</span>
              </span>
            </label>
          </fieldset>
          {assignmentMode === "direct" &&
            (workers.length ? (
              <select
                required
                value={workerId}
                onChange={(e) => setWorkerId(e.target.value)}
                className={fieldClass}
              >
                <option value="">اختر حرفياً مرتبطاً</option>
                {workers.map((worker) => (
                  <option key={worker.id} value={worker.id}>
                    {worker.name} · {activeCount(worker.id)} نشطة
                  </option>
                ))}
              </select>
            ) : (
              <p className="rounded-xl bg-amber-50 p-3 text-xs text-amber-900">
                لا يوجد حرفيون مرتبطون بعد. اربطهم عبر رمز QR أولاً.
              </p>
            ))}
          {error && (
            <p role="alert" className="text-xs text-destructive">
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
            >
              إلغاء
            </button>
            <button
              disabled={action.isPending || (assignmentMode === "direct" && !workers.length)}
              className="rounded-xl bg-foreground py-3 text-sm font-bold text-background disabled:opacity-50"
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
      <section className="mt-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-extrabold">
            الطلبيات <span className="text-muted-foreground">({orders.length})</span>
          </h2>
          {!isLoading && <span className="text-[11px] text-muted-foreground">تتحدث تلقائياً</span>}
        </div>
        {isLoading ? (
          <div className="space-y-3">
            <div className="h-40 animate-pulse rounded-2xl bg-card" />
            <div className="h-32 animate-pulse rounded-2xl bg-card" />
          </div>
        ) : isError ? (
          <div className="rounded-2xl border border-border bg-card p-5 text-center">
            <p className="text-sm font-bold">تعذر تحميل الطلبيات</p>
            <p className="mt-1 text-xs text-muted-foreground">تحقق من الاتصال ثم أعد المحاولة.</p>
            <button
              type="button"
              onClick={() => void refetch()}
              className="mt-3 rounded-lg border border-border px-4 py-2 text-xs font-bold"
            >
              إعادة المحاولة
            </button>
          </div>
        ) : orders.length ? (
          orders.map((order) => {
            const assignedWorker = workers.find((worker) => worker.id === order.workerId);
            const materials = order.materials ?? [];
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
                    <h3 className="font-bold text-foreground">{order.title}</h3>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {sourceLabels[order.source]} · {order.specialty}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold ${statusTone[order.status]}`}
                  >
                    {statusLabels[order.status]}
                    {order.priority === "urgent" && order.status !== "completed"
                      ? " · مستعجلة"
                      : ""}
                  </span>
                </div>
                <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <CalendarDays className="size-3.5" /> التسليم: {dateLabel(order.deliveryDate)}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Package className="size-3.5" /> الكمية: {numberLabel(order.quantity ?? 1)}{" "}
                    {order.productUnit || "قطعة"}
                  </span>
                  {assignedWorker && (
                    <span className="inline-flex items-center gap-1">
                      <UserRound className="size-3.5" /> {assignedWorker.name} ·{" "}
                      {activeCount(assignedWorker.id)} نشطة
                    </span>
                  )}
                </div>
                {order.status === "inProgress" && (
                  <label className="mt-3 block text-xs font-semibold text-muted-foreground">
                    الكمية المنجزة
                    <input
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
                      className={fieldClass}
                    />
                  </label>
                )}
                {order.status === "completed" && (
                  <p className="mt-2 text-xs font-semibold text-emerald-800">
                    الكمية المضافة للمنتجات الجاهزة:{" "}
                    {numberLabel(order.producedQuantity ?? order.quantity ?? 1)}{" "}
                    {order.productUnit || "قطعة"}
                  </p>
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
                      {materials.length} مواد
                    </span>
                  </div>
                  {materials.length ? (
                    <ul className="mt-2 space-y-2">
                      {materials.map((material, index) => {
                        const stock = inventory.find(
                          (item) => item.id === material.inventoryItemId,
                        );
                        const available = Number(stock?.quantity ?? 0);
                        const required = Number(material.quantity);
                        const stockLabel = material.deducted
                          ? "تم الصرف"
                          : !stock
                            ? "غير مرتبط بالمخزون"
                            : available >= required
                              ? `متوفر ${numberLabel(available)} ${material.unit}`
                              : `ناقص · المتوفر ${numberLabel(available)} ${material.unit}`;
                        const stockTone = material.deducted
                          ? "text-emerald-800"
                          : !stock || available < required
                            ? "text-amber-800"
                            : "text-emerald-800";
                        return (
                          <li
                            key={`${material.inventoryItemId}-${index}`}
                            className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-lg bg-surface px-3 py-2 text-xs"
                          >
                            <span className="font-semibold">
                              {material.itemName}{" "}
                              <span className="font-normal text-muted-foreground">
                                · {numberLabel(required)} {material.unit}
                              </span>
                            </span>
                            <span className={`text-[10px] font-bold ${stockTone}`}>
                              {stockLabel}
                            </span>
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
                        <ClipboardList className="size-4 text-muted-foreground" /> سجل التقدم{" "}
                        <span className="font-normal text-muted-foreground">({events.length})</span>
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
                {owner && order.status === "available" && workers.length > 0 && (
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
                  >
                    {order.status === "reserved" ? "بدء التنفيذ في الورشة" : "تسجيل الطلبية كمنجزة"}
                  </button>
                )}
              </article>
            );
          })
        ) : (
          <div className="rounded-2xl border border-dashed border-border bg-card px-5 py-10 text-center">
            <ClipboardList className="mx-auto size-8 text-muted-foreground" />
            <p className="mt-3 text-sm font-bold text-foreground">لا توجد طلبيات بعد</p>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              أضف طلبات الزبائن، وحدد كمياتها وموادها، ثم أتحها للحجز أو أسندها لحرفي مرتبط.
            </p>
          </div>
        )}
      </section>
    </main>
  );
}
