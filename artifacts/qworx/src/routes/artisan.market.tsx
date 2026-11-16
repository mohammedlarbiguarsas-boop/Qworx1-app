import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Clock3, PackageCheck } from "lucide-react";
import { useState } from "react";

import { useI18n } from "@/lib/i18n";
import { useQworxState, type QworxTask } from "@/lib/qworx";
import { ArtisanNav } from "@/components/ArtisanExperience";

export const Route = createFileRoute("/artisan/market")({ component: WorkerMarket });

function WorkerMarket() {
  const { dir } = useI18n();
  const { state, action, isLoading } = useQworxState();
  const [warningTask, setWarningTask] = useState<QworxTask | null>(null);
  const [error, setError] = useState("");
  const activeTasks = (state?.tasks ?? []).filter((task) => task.status === "inProgress");

  const claim = async (task: QworxTask) => {
    setError("");
    try {
      await action.mutateAsync({ data: { action: "claimTask", data: { taskId: task.id } } });
      setWarningTask(null);
    } catch {
      setError("هذه القطعة استلمها عامل آخر. حدّث الصفحة وحاول مجدداً.");
    }
  };

  const complete = async (taskId: string) => {
    try {
      await action.mutateAsync({ data: { action: "completeTask", data: { taskId } } });
    } catch {
      setError("تعذر تسجيل الإنجاز. أعد المحاولة.");
    }
  };

  return (
    <>
    <main dir={dir} className="mx-auto min-h-screen max-w-md bg-background px-5 pb-12 pt-10">
      <Link to="/artisan" className="inline-flex items-center gap-2 text-sm font-bold text-muted-foreground"><ArrowLeft className="size-4 rtl:rotate-180" /> مساحة العامل</Link>
      <h1 className="mt-6 text-2xl font-extrabold text-foreground">سوق العمل</h1>
      <p className="mt-1 text-sm text-muted-foreground">قطع متاحة من الورشات المرتبط بها حسابك.</p>
      <Link to="/artisan/join" className="mt-4 inline-flex rounded-xl border border-border bg-card px-4 py-2 text-xs font-bold">ربط ورشة عبر QR</Link>
      {error && <p role="alert" className="mt-4 text-sm text-destructive">{error}</p>}
      <section className="mt-5 space-y-3">
        {isLoading ? <p className="text-sm text-muted-foreground">جارٍ التحميل…</p> :
          state?.availableTasks?.length ? state.availableTasks.map((task) => (
            <article key={task.id} className="rounded-2xl bg-card p-4 shadow-sm">
              <h2 className="font-bold text-foreground">{task.title}</h2>
              <p className="mt-1 text-xs text-muted-foreground">المرحلة: {task.stage} · الأجر: {new Intl.NumberFormat("fr-DZ").format(task.payDzd)} دج</p>
              <button type="button" onClick={() => activeTasks.length ? setWarningTask(task) : void claim(task)} disabled={action.isPending} className="mt-3 w-full rounded-xl bg-foreground py-3 text-sm font-bold text-background">استلام القطعة</button>
            </article>
          )) : <p className="rounded-2xl bg-card p-5 text-center text-sm text-muted-foreground">لا توجد قطع متاحة حالياً. اربط ورشة أو عد لاحقاً.</p>}
      </section>
      {activeTasks.length > 0 && <section className="mt-8 space-y-2">
        <h2 className="font-bold text-foreground">أعمال قيد الإنجاز</h2>
        {activeTasks.map((task) => <article key={task.id} className="flex items-center justify-between gap-3 rounded-2xl bg-card p-4">
          <span><strong className="block text-sm">{task.title}</strong><span className="text-xs text-muted-foreground"><Clock3 className="me-1 inline size-3" />{task.stage}</span></span>
          <button type="button" onClick={() => void complete(task.id)} className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-emerald-700 px-3 py-2 text-xs font-bold text-white"><PackageCheck className="size-4" /> تم إنجاز المرحلة ✔️</button>
        </article>)}
      </section>}
      {warningTask && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-5">
          <section className="w-full max-w-sm rounded-2xl bg-card p-5 shadow-xl">
            <h2 className="text-lg font-extrabold">تنبيه مرن</h2>
            <p className="mt-2 text-sm text-muted-foreground">لديك {activeTasks.length} قطعة قيد الإنجاز: {activeTasks.map((task) => task.title).join("، ")}. يمكنك مع ذلك استلام قطعة أخرى.</p>
            <div className="mt-5 flex gap-2">
              <button onClick={() => setWarningTask(null)} className="flex-1 rounded-xl border border-border py-3 text-sm font-bold">ليس الآن</button>
              <button onClick={() => void claim(warningTask)} className="flex-1 rounded-xl bg-foreground py-3 text-sm font-bold text-background">استلام على مسؤوليتي</button>
            </div>
          </section>
        </div>
      )}
    </main>
    <ArtisanNav active="market" />
    </>
  );
}
