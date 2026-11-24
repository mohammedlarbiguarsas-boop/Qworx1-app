import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, Clock3, PackageCheck } from "lucide-react";
import { useEffect, useState } from "react";

import { ArtisanNav } from "@/components/ArtisanExperience";
import { useI18n } from "@/lib/i18n";
import { useProfession } from "@/lib/profession";
import { useQworxState, type QworxTask, type QworxWorkshopOrder } from "@/lib/qworx";

export const Route = createFileRoute("/artisan/market")({ component: WorkerMarket });

function formatWorkDate(value?: string | null) {
  if (!value) return "غير محدد";
  return new Intl.DateTimeFormat("ar-DZ", {
    dateStyle: "medium",
    timeZone: "Africa/Algiers",
  }).format(new Date(`${value}T12:00:00Z`));
}

function WorkerMarket() {
  const { dir } = useI18n();
  const { profession, ready } = useProfession();
  const navigate = useNavigate();
  const { state, action, isLoading } = useQworxState();
  const [warningTask, setWarningTask] = useState<QworxTask | null>(null);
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
  const workshopOrders = state?.workshopOrders ?? [];
  const activeWorkCount = (id: string | null, workshopId?: string) =>
    state?.activeWorkCounts?.find((item) => item.workerId === id && (!workshopId || item.workshopId === workshopId))?.count ?? 0;

  useEffect(() => {
    if (ready && profession !== "worker") {
      navigate({ to: profession ? "/" : "/onboarding" });
    }
  }, [navigate, profession, ready]);

  const claim = async (task: QworxTask) => {
    setError("");
    try {
      await action.mutateAsync({ data: { action: "claimTask", data: { taskId: task.id } } });
      setWarningTask(null);
    } catch {
      setError("تعذر حجز العمل لليوم. ربما حجزه حرفي آخر أو لم يعد حسابك مرتبطاً بالورشة.");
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

  const updateWorkshopOrder = async (order: QworxWorkshopOrder, status: "reserved" | "inProgress" | "completed") => {
    setError("");
    try {
      if (status === "reserved") {
        await action.mutateAsync({
          data: { action: "bookWorkshopOrder", data: { orderId: order.id } },
        });
      } else {
        await action.mutateAsync({
          data: { action: "updateWorkshopOrderStatus", data: { orderId: order.id, status } },
        });
      }
    } catch {
      setError(status === "reserved"
        ? "تعذر حجز الطلبية؛ ربما حجزها حرفي آخر."
        : "تعذر تحديث حالة الطلبية. أعد تحميل الصفحة وحاول مجدداً.");
    }
  };

  if (!ready || profession !== "worker") return null;

  return (
    <>
      <main dir={dir} className="mx-auto min-h-screen max-w-md bg-background px-5 pb-12 pt-10">
        <Link
          to="/artisan"
          data-testid="link-market-home"
          className="inline-flex items-center gap-2 text-sm font-bold text-muted-foreground"
        >
          <ArrowLeft className="size-4 rtl:rotate-180" /> مساحة العامل
        </Link>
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
              <p className="mt-1 text-xs text-muted-foreground">تظهر هنا الطلبات المخصصة لفريق ورشتك فقط.</p>
            </header>
            {!!state?.activeWorkCounts?.length && (
              <div className="rounded-2xl border border-border bg-card p-4">
                <h3 className="text-xs font-bold text-muted-foreground">الطلبيات النشطة للفريق</h3>
                <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
                  {state.activeWorkCounts.map((item) => (
                    <div key={`${item.workshopId}-${item.workerId}`} className="min-w-28 rounded-xl bg-surface px-3 py-2.5">
                      <p className="truncate text-xs font-bold text-foreground">{item.workerName}</p>
                      <p className="mt-1 text-[10px] text-muted-foreground">{item.count} نشطة · {item.workshopName}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {workshopOrders.length ? workshopOrders.map((order) => (
              <article key={order.id} className="rounded-2xl border border-border bg-card p-4 shadow-sm" data-testid={`card-member-workshop-order-${order.id}`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="font-bold text-foreground">{order.title}</h3>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {order.source === "facebook" ? "فيسبوك" : order.source === "instagram" ? "إنستغرام" : order.source === "tiktok" ? "تيك توك" : "مباشر"}
                      {" · "}{order.specialty}
                    </p>
                  </div>
                  <span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold ${order.status === "completed" ? "bg-emerald-50 text-emerald-800" : order.priority === "urgent" ? "bg-orange-50 text-orange-800" : "bg-surface text-secondary-foreground"}`}>
                    {order.status === "available" ? "متاحة" : order.status === "reserved" ? "محجوزة" : order.status === "inProgress" ? "قيد التنفيذ في الورشة" : "منجزة"}
                    {order.priority === "urgent" && order.status !== "completed" ? " · مستعجلة" : ""}
                  </span>
                </div>
                <p className="mt-2 text-[11px] text-muted-foreground">
                  {order.workshopName}
                  {order.status === "available" ? ` · لديك ${activeWorkCount(state?.profile?.id ?? null, order.workshopId)} طلبيات نشطة` : ""}
                </p>
                {order.notes && <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-secondary-foreground">{order.notes}</p>}
                {order.deliveryDate && <p className="mt-2 text-xs text-muted-foreground">موعد التسليم: {formatWorkDate(order.deliveryDate)}</p>}
                {order.status === "available" ? (
                  <button type="button" onClick={() => void updateWorkshopOrder(order, "reserved")} disabled={action.isPending}
                    className="mt-3 w-full rounded-xl bg-foreground py-3 text-sm font-bold text-background disabled:opacity-50">
                    حجز للعمل في الورشة
                  </button>
                ) : order.workerId === state?.profile?.id && order.status === "reserved" ? (
                  <button type="button" onClick={() => void updateWorkshopOrder(order, "inProgress")} disabled={action.isPending}
                    className="mt-3 w-full rounded-xl border border-border py-3 text-sm font-bold disabled:opacity-50">بدء التنفيذ في الورشة</button>
                ) : order.workerId === state?.profile?.id && order.status === "inProgress" ? (
                  <button type="button" onClick={() => void updateWorkshopOrder(order, "completed")} disabled={action.isPending}
                    className="mt-3 w-full rounded-xl bg-emerald-700 py-3 text-sm font-bold text-white disabled:opacity-50">تسجيل الطلبية كمنجزة</button>
                ) : order.workerId === state?.profile?.id ? (
                  <p className="mt-3 text-xs font-semibold text-emerald-800">أنجزت هذه الطلبية.</p>
                ) : null}
              </article>
            )) : (
              <p className="rounded-2xl bg-card p-4 text-sm text-muted-foreground">لا توجد طلبيات متاحة أو مسندة إليك حالياً.</p>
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

            <section className="mt-5 space-y-3">
              {isLoading ? (
                <p className="text-sm text-muted-foreground">جارٍ التحميل…</p>
              ) : state?.availableTasks?.length ? (
                state.availableTasks.map((task) => (
                  <article
                    key={task.id}
                    data-testid={`card-available-task-${task.id}`}
                    className="rounded-2xl bg-card p-4 shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h2 className="font-bold text-foreground">{task.title}</h2>
                        <p className="mt-1 text-xs text-muted-foreground">
                          متاح بموافقة الورشة · {task.stage}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-800">
                        متاح اليوم
                      </span>
                    </div>
                    <p className="mt-2 text-xs text-muted-foreground">
                      الأجر: {new Intl.NumberFormat("fr-DZ").format(task.payDzd)} دج
                    </p>
                    <button
                      type="button"
                      onClick={() => (activeTasks.length ? setWarningTask(task) : void claim(task))}
                      disabled={action.isPending || !isWorkerAccount || !connectedWorkshops.length}
                      data-testid={`button-book-task-${task.id}`}
                      className="mt-3 w-full rounded-xl bg-foreground py-3 text-sm font-bold text-background disabled:opacity-50"
                    >
                      احجز لليوم
                    </button>
                  </article>
                ))
              ) : (
                <p className="rounded-2xl bg-card p-5 text-center text-sm text-muted-foreground">
                  {connectedWorkshops.length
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
                      <span className="text-xs text-muted-foreground">
                        <Clock3 className="me-1 inline size-3" />
                        موعد الحجز: {formatWorkDate(task.bookedFor)} · {task.stage}
                      </span>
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
                      <span className="text-xs text-muted-foreground">
                        {task.stage} ·{" "}
                        {task.bookedFor ? `حجز ${formatWorkDate(task.bookedFor)}` : "مكتمل"}
                      </span>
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
                  onClick={() => void claim(warningTask)}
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
