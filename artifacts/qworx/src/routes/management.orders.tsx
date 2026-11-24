import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, CalendarDays, ClipboardList, Plus, UserRound } from "lucide-react";
import { useState } from "react";

import { useI18n } from "@/lib/i18n";
import { useQworxState, type QworxWorkshopOrder } from "@/lib/qworx";

export const Route = createFileRoute("/management/orders")({ component: WorkshopOrders });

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

function dateLabel(value?: string | null) {
  if (!value) return "غير محدد";
  return new Intl.DateTimeFormat("ar-DZ", {
    dateStyle: "medium",
    timeZone: "Africa/Algiers",
  }).format(new Date(`${value}T12:00:00Z`));
}

function WorkshopOrders() {
  const { dir } = useI18n();
  const { state, action, isLoading } = useQworxState();
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState("");
  const [source, setSource] = useState<QworxWorkshopOrder["source"]>("direct");
  const [specialty, setSpecialty] = useState("تنجيد");
  const [notes, setNotes] = useState("");
  const [deliveryDate, setDeliveryDate] = useState("");
  const [priority, setPriority] = useState<QworxWorkshopOrder["priority"]>("normal");
  const [assignmentMode, setAssignmentMode] = useState<"open" | "direct">("open");
  const [workerId, setWorkerId] = useState("");
  const [assignmentSelections, setAssignmentSelections] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const workers = (state?.relations ?? []).flatMap((relation) => relation.profile ? [relation.profile] : []);
  const orders = state?.workshopOrders ?? [];
  const activeCount = (id: string | null) =>
    state?.activeWorkCounts?.find((item) => item.workerId === id && item.workshopId === state?.workshop?.id)?.count ?? 0;
  const owner = state?.profile?.role === "workshopOwner";

  const createOrder = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setNotice("");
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
            ...(assignmentMode === "direct" ? { workerId } : {}),
          },
        },
      });
      setTitle("");
      setNotes("");
      setDeliveryDate("");
      setWorkerId("");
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
    try {
      await action.mutateAsync({
        data: { action: "assignWorkshopOrder", data: { orderId, workerId: selectedWorkerId } },
      });
      setNotice("تم إسناد الطلبية للحرفي.");
    } catch {
      setError("تعذر إسناد الطلبية؛ ربما حجزها أحد أعضاء الفريق.");
    }
  };

  const advanceOrder = async (order: QworxWorkshopOrder) => {
    const status = order.status === "reserved" ? "inProgress" : "completed";
    setError("");
    try {
      await action.mutateAsync({
        data: { action: "updateWorkshopOrderStatus", data: { orderId: order.id, status } },
      });
    } catch {
      setError("تعذر تحديث الحالة. حدّث القائمة وحاول مرة أخرى.");
    }
  };

  return (
    <main dir={dir} className="mx-auto min-h-screen max-w-md bg-background px-5 pb-12 pt-8">
      <Link to="/management" className="inline-flex items-center gap-2 text-sm font-semibold text-muted-foreground">
        <ArrowRight className="size-4 rtl:rotate-180" /> لوحة الإدارة
      </Link>
      <header className="mt-5 flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-foreground">سجل طلبيات الورشة</h1>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">
            اجمع الطلبات من مختلف المصادر ووزّعها على فريقك المرتبط.
          </p>
        </div>
        {owner && (
          <button
            type="button"
            onClick={() => { setShowForm((value) => !value); setError(""); }}
            className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl bg-foreground px-3 text-xs font-bold text-background"
            data-testid="button-add-workshop-order"
          >
            <Plus className="size-4" /> طلبية
          </button>
        )}
      </header>

      {workers.length > 0 && (
        <section className="mt-4 rounded-2xl border border-border bg-card p-4">
          <h2 className="text-xs font-bold text-muted-foreground">توزيع العمل النشط</h2>
          <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
            {workers.map((worker) => (
              <div key={worker.id} className="min-w-28 rounded-xl bg-surface px-3 py-2.5">
                <p className="truncate text-xs font-bold text-foreground">{worker.name}</p>
                <p className="mt-1 text-[11px] text-muted-foreground">{activeCount(worker.id)} طلبية نشطة</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {showForm && owner && (
        <form onSubmit={createOrder} className="mt-4 space-y-3 rounded-2xl border border-border bg-card p-4 shadow-sm">
          <h2 className="font-bold text-foreground">إضافة طلبية جديدة</h2>
          <input required maxLength={140} value={title} onChange={(event) => setTitle(event.target.value)}
            placeholder="عنوان الطلبية أو اسم الموديل"
            className="h-11 w-full rounded-xl border border-border bg-background px-3 text-sm" />
          <div className="grid grid-cols-2 gap-2">
            <label className="text-[11px] font-semibold text-muted-foreground">
              مصدر الطلب
              <select value={source} onChange={(event) => setSource(event.target.value as typeof source)}
                className="mt-1 h-10 w-full rounded-xl border border-border bg-background px-2 text-xs text-foreground">
                <option value="facebook">فيسبوك</option>
                <option value="instagram">إنستغرام</option>
                <option value="tiktok">تيك توك</option>
                <option value="direct">مباشر</option>
              </select>
            </label>
            <label className="text-[11px] font-semibold text-muted-foreground">
              التخصص المطلوب
              <input required maxLength={60} value={specialty} onChange={(event) => setSpecialty(event.target.value)}
                placeholder="خياطة، تنجيد، نجارة..."
                className="mt-1 h-10 w-full rounded-xl border border-border bg-background px-2 text-xs text-foreground" />
            </label>
            <label className="text-[11px] font-semibold text-muted-foreground">
              موعد التسليم
              <input type="date" value={deliveryDate} onChange={(event) => setDeliveryDate(event.target.value)}
                className="mt-1 h-10 w-full rounded-xl border border-border bg-background px-2 text-xs text-foreground" />
            </label>
            <label className="text-[11px] font-semibold text-muted-foreground">
              الأولوية
              <select value={priority} onChange={(event) => setPriority(event.target.value as typeof priority)}
                className="mt-1 h-10 w-full rounded-xl border border-border bg-background px-2 text-xs text-foreground">
                <option value="normal">عادية</option>
                <option value="urgent">مستعجلة</option>
              </select>
            </label>
          </div>
          <textarea maxLength={500} rows={2} value={notes} onChange={(event) => setNotes(event.target.value)}
            placeholder="ملاحظات مختصرة (اختياري)"
            className="w-full resize-none rounded-xl border border-border bg-background px-3 py-2.5 text-sm" />
          <fieldset className="space-y-2">
            <legend className="text-xs font-bold">طريقة توزيع الطلبية</legend>
            <label className="flex items-center gap-2 rounded-xl border border-border p-3 text-xs">
              <input type="radio" checked={assignmentMode === "open"} onChange={() => { setAssignmentMode("open"); setWorkerId(""); }} />
              <span><strong className="block">إتاحتها لحجز الفريق</strong><span className="text-muted-foreground">يحجزها حرفي مرتبط واحد، والأسبق لا يحرم غيره من الطلبات التالية.</span></span>
            </label>
            <label className="flex items-center gap-2 rounded-xl border border-border p-3 text-xs">
              <input type="radio" checked={assignmentMode === "direct"} onChange={() => setAssignmentMode("direct")} />
              <span><strong className="block">إسناد مباشر</strong><span className="text-muted-foreground">تُسند لحرفي مرتبط تختاره.</span></span>
            </label>
          </fieldset>
          {assignmentMode === "direct" && (
            workers.length ? (
              <select required value={workerId} onChange={(event) => setWorkerId(event.target.value)}
                className="h-11 w-full rounded-xl border border-border bg-background px-3 text-sm">
                <option value="">اختر حرفياً مرتبطاً</option>
                {workers.map((worker) => <option key={worker.id} value={worker.id}>{worker.name} · {activeCount(worker.id)} نشطة</option>)}
              </select>
            ) : <p className="rounded-xl bg-amber-50 p-3 text-xs text-amber-900">لا يوجد حرفيون مرتبطون بعد. اربطهم عبر رمز QR أولاً.</p>
          )}
          {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setShowForm(false)} className="rounded-xl border border-border py-3 text-sm font-bold">إلغاء</button>
            <button disabled={action.isPending || (assignmentMode === "direct" && !workers.length)}
              className="rounded-xl bg-foreground py-3 text-sm font-bold text-background disabled:opacity-50">
              {action.isPending ? "جارٍ الحفظ…" : "حفظ الطلبية"}
            </button>
          </div>
        </form>
      )}

      {notice && <p role="status" className="mt-3 rounded-xl bg-emerald-50 px-3 py-2.5 text-xs font-semibold text-emerald-800">{notice}</p>}
      {error && !showForm && <p role="alert" className="mt-3 rounded-xl bg-destructive/10 px-3 py-2.5 text-xs text-destructive">{error}</p>}

      <section className="mt-5 space-y-3">
        {isLoading ? (
          <div className="h-28 animate-pulse rounded-2xl bg-card" />
        ) : orders.length ? orders.map((order) => {
          const assignedWorker = workers.find((worker) => worker.id === order.workerId);
          return (
            <article key={order.id} className="rounded-2xl border border-border bg-card p-4 shadow-sm" data-testid={`card-workshop-order-${order.id}`}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="font-bold text-foreground">{order.title}</h2>
                  <p className="mt-1 text-xs text-muted-foreground">{sourceLabels[order.source]} · {order.specialty}</p>
                </div>
                <span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold ${order.status === "completed" ? "bg-emerald-50 text-emerald-800" : order.priority === "urgent" ? "bg-orange-50 text-orange-800" : "bg-surface text-secondary-foreground"}`}>
                  {statusLabels[order.status]}{order.priority === "urgent" && order.status !== "completed" ? " · مستعجلة" : ""}
                </span>
              </div>
              {order.notes && <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-secondary-foreground">{order.notes}</p>}
              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
                <span className="inline-flex items-center gap-1"><CalendarDays className="size-3.5" /> التسليم: {dateLabel(order.deliveryDate)}</span>
                {assignedWorker && <span className="inline-flex items-center gap-1"><UserRound className="size-3.5" /> {assignedWorker.name} · {activeCount(assignedWorker.id)} نشطة</span>}
              </div>
              {owner && order.status === "available" && workers.length > 0 && (
                <div className="mt-3 flex gap-2">
                  <select value={assignmentSelections[order.id] ?? ""} onChange={(event) => setAssignmentSelections((current) => ({ ...current, [order.id]: event.target.value }))}
                    aria-label={`إسناد ${order.title} إلى حرفي`}
                    className="h-10 min-w-0 flex-1 rounded-xl border border-border bg-background px-2 text-xs">
                    <option value="">اتركها متاحة للحجز</option>
                    {workers.map((worker) => <option key={worker.id} value={worker.id}>{worker.name} · {activeCount(worker.id)} نشطة</option>)}
                  </select>
                  <button type="button" onClick={() => void assignOrder(order.id)} disabled={!assignmentSelections[order.id] || action.isPending}
                    className="rounded-xl bg-foreground px-3 text-xs font-bold text-background disabled:opacity-40">إسناد</button>
                </div>
              )}
              {owner && (order.status === "reserved" || order.status === "inProgress") && (
                <button type="button" onClick={() => void advanceOrder(order)} disabled={action.isPending}
                  className="mt-3 w-full rounded-xl border border-border py-2.5 text-xs font-bold">
                  {order.status === "reserved" ? "بدء التنفيذ في الورشة" : "تسجيل الطلبية كمنجزة"}
                </button>
              )}
            </article>
          );
        }) : (
          <div className="rounded-2xl border border-dashed border-border bg-card px-5 py-10 text-center">
            <ClipboardList className="mx-auto size-8 text-muted-foreground" />
            <p className="mt-3 text-sm font-bold text-foreground">لا توجد طلبيات بعد</p>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">أضف طلبات الزبائن ثم أتحها للحجز أو أسندها لحرفي مرتبط.</p>
          </div>
        )}
      </section>
    </main>
  );
}
