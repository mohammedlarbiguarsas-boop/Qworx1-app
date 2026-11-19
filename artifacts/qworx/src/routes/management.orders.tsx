import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Check, ChevronDown, Undo2 } from "lucide-react";
import { useEffect, useState } from "react";
import { useQworxState } from "@/lib/qworx";

import { useI18n } from "@/lib/i18n";
import { orders, stageKey, stageOrder, type Stage } from "@/lib/orders";

const storageKey = "qworx.management.order-stages.v1";
type StageOverrides = Record<string, Stage>;

function readStages(): StageOverrides {
  try {
    return JSON.parse(localStorage.getItem(storageKey) || "{}") as StageOverrides;
  } catch {
    return {};
  }
}

function formatBookedFor(value?: string | null) {
  if (!value) return "غير محدد";
  return new Intl.DateTimeFormat("ar-DZ", {
    dateStyle: "medium",
    timeZone: "Africa/Algiers",
  }).format(new Date(`${value}T12:00:00Z`));
}

function taskStatusLabel(status: string) {
  if (status === "completed") return "منجزة ✔";
  if (status === "inProgress") return "محجوزة";
  return "معتمدة ومتاحة";
}

export const Route = createFileRoute("/management/orders")({ component: OrderManagement });

function OrderManagement() {
  const { dir, t } = useI18n();
  const { state, action } = useQworxState();
  const [stages, setStages] = useState<StageOverrides>({});
  const [taskTitle, setTaskTitle] = useState("");
  const [taskStage, setTaskStage] = useState<Stage>("carcass");
  const [taskPay, setTaskPay] = useState("");
  const [taskError, setTaskError] = useState("");

  useEffect(() => setStages(readStages()), []);
  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(stages));
    } catch {
      /* Keep changes for this session. */
    }
  }, [stages]);

  const setStage = (id: string, stage: Stage) =>
    setStages((current) => ({ ...current, [id]: stage }));
  const addTask = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setTaskError("");
    try {
      await action.mutateAsync({
        data: {
          action: "createTask",
          data: { title: taskTitle, stage: taskStage, payDzd: Number(taskPay) },
        },
      });
      setTaskTitle("");
      setTaskPay("");
    } catch {
      setTaskError("تعذر إضافة القطعة. تأكد من إدخال أجر صحيح.");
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
      <h1 className="mt-6 text-2xl font-extrabold text-foreground">إدارة الطلبات وتتبعها</h1>
      <p className="mt-1 text-sm text-muted-foreground">غيّر المرحلة أو تراجع خطوة عند الحاجة.</p>
      <form onSubmit={addTask} className="mt-5 space-y-2 rounded-2xl bg-card p-4 shadow-sm">
        <h2 className="font-bold text-foreground">إضافة قطعة إلى سوق العمل</h2>
        <input required maxLength={140} value={taskTitle} onChange={(event) => setTaskTitle(event.target.value)} placeholder="اسم القطعة" className="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm" />
        <div className="flex gap-2">
          <select value={taskStage} onChange={(event) => setTaskStage(event.target.value as Stage)} className="h-10 flex-1 rounded-xl border border-border bg-background px-2 text-xs">
            {stageOrder.map((stage) => <option key={stage} value={stage}>{t(stageKey[stage])}</option>)}
          </select>
          <input required type="number" min="0" step="100" value={taskPay} onChange={(event) => setTaskPay(event.target.value)} placeholder="الأجر بالدج" className="h-10 w-32 rounded-xl border border-border bg-background px-3 text-xs" />
        </div>
        {taskError && <p role="alert" className="text-xs text-destructive">{taskError}</p>}
        <button disabled={action.isPending} className="w-full rounded-xl bg-foreground py-3 text-sm font-bold text-background">إضافة للمتاح</button>
      </form>
      {state?.tasks?.length ? (
        <section className="mt-5 space-y-2">
          <h2 className="font-bold text-foreground">قطع سوق العمل</h2>
          {state.tasks.map((task) => (
            <article
              key={task.id}
              data-testid={`card-workshop-task-${task.id}`}
              className="rounded-2xl bg-card p-4 shadow-sm"
            >
              <div className="flex justify-between gap-2">
                <strong>{task.title}</strong>
                <span data-testid={`status-workshop-task-${task.id}`} className="text-xs">
                  {taskStatusLabel(task.status)}
                </span>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                {t(stageKey[task.stage as Stage])} ·{" "}
                {new Intl.NumberFormat("fr-DZ").format(task.payDzd)} دج
              </p>
              {task.status !== "available" && (
                <p className="mt-1 text-xs text-muted-foreground">
                  {task.status === "inProgress" ? "الحرفي: " : "الحجز كان للحرفي: "}
                  {state.workerDirectory?.find((worker) => worker.id === task.workerId)?.name ?? "حرفي"}
                  {" · موعد الحجز: "}
                  {formatBookedFor(task.bookedFor)}
                </p>
              )}
            </article>
          ))}
        </section>
      ) : null}
      <section className="mt-6 space-y-4">
        {orders.map((order) => {
          const stage = stages[order.id] ?? order.stage;
          const index = stageOrder.indexOf(stage);
          const previousStage = stageOrder[index - 1];
          return (
            <article key={order.id} className="rounded-2xl bg-card p-4 shadow-sm">
              <header className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-bold text-foreground">{order.sofa}</h2>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {order.customer} · التسليم {order.deliveryDate}
                  </p>
                </div>
                <span className="shrink-0 rounded-full bg-surface px-2.5 py-1 text-xs font-semibold text-secondary-foreground">
                  {t(stageKey[stage])}
                </span>
              </header>
              <ol className="mt-4 flex items-center gap-1 overflow-x-auto pb-1">
                {stageOrder.map((item, i) => (
                  <li key={item} className="flex shrink-0 items-center gap-1">
                    <span
                      className={`flex items-center gap-1 rounded-lg px-2 py-1.5 text-[10px] font-semibold ${i < index ? "bg-primary/10 text-primary" : i === index ? "bg-foreground text-background" : "bg-surface text-muted-foreground"}`}
                    >
                      {i < index && <Check className="size-3" />}
                      {t(stageKey[item])}
                    </span>
                    {i < stageOrder.length - 1 && <span className="text-muted-foreground">›</span>}
                  </li>
                ))}
              </ol>
              <p className="mt-3 text-xs text-muted-foreground">
                العامل المسؤول:{" "}
                <span className="font-semibold text-foreground">{order.worker}</span> ·{" "}
                {t(order.workerSpecialityKey)}
              </p>
              <div className="mt-4 flex gap-2">
                <label className="relative flex flex-1 items-center rounded-xl border border-border bg-background">
                  <span className="sr-only">تغيير المرحلة</span>
                  <select
                    value={stage}
                    onChange={(event) => setStage(order.id, event.target.value as Stage)}
                    className="h-11 w-full appearance-none bg-transparent px-3 text-xs font-semibold text-foreground"
                  >
                    {stageOrder.map((item) => (
                      <option key={item} value={item}>
                        {t(stageKey[item])}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute end-3 size-4 text-muted-foreground" />
                </label>
                <button
                  type="button"
                  disabled={index <= 0 || !previousStage}
                  onClick={() => previousStage && setStage(order.id, previousStage)}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 text-xs font-bold text-amber-900 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Undo2 className="size-4" /> تراجع للحالة السابقة
                </button>
              </div>
            </article>
          );
        })}
      </section>
    </main>
  );
}
