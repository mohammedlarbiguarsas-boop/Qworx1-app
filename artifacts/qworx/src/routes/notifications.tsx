import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Bell, CheckCheck } from "lucide-react";

import { useI18n } from "@/lib/i18n";
import { useQworxNotifications } from "@/lib/qworx";

export const Route = createFileRoute("/notifications")({
  head: () => ({
    meta: [
      { title: "Notifications — Qworx" },
      { name: "description", content: "Recent workshop and work notifications." },
    ],
  }),
  component: NotificationsPage,
});

function NotificationsPage() {
  const { dir } = useI18n();
  const { notifications, action, isLoading } = useQworxNotifications();
  const unread = notifications.filter((item) => !item.readAt).length;

  const markAllRead = async () => {
    if (!unread || action.isPending) return;
    await action.mutateAsync({ data: { action: "markNotificationsRead", data: {} } });
  };

  return (
    <main dir={dir} className="mx-auto min-h-screen max-w-md bg-background px-5 pb-12 pt-10">
      <header className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link to="/" aria-label="العودة للرئيسية" className="flex size-10 items-center justify-center rounded-full border border-border bg-card text-foreground">
            <ArrowLeft className="size-4 rtl:rotate-180" />
          </Link>
          <div>
            <h1 className="text-xl font-extrabold text-foreground">الإشعارات</h1>
            <p className="text-xs text-muted-foreground">{unread} غير مقروء</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void markAllRead().catch(() => undefined)}
          disabled={!unread || action.isPending}
          className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-2 text-xs font-bold text-foreground disabled:opacity-40"
        >
          <CheckCheck className="size-4" />
          تعليم كمقروء
        </button>
      </header>

      <section aria-label="قائمة الإشعارات" className="mt-6 overflow-hidden rounded-2xl border border-border bg-card">
        {isLoading ? (
          <p className="p-6 text-center text-sm text-muted-foreground">جارٍ تحميل الإشعارات…</p>
        ) : notifications.length ? notifications.map((item) => (
          <a key={item.id} href={item.href} className={`block border-b border-border px-4 py-4 last:border-b-0 hover:bg-surface ${item.readAt ? "" : "bg-primary/5"}`}>
            <div className="flex items-start gap-3">
              <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full bg-surface text-foreground">
                <Bell className="size-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-start justify-between gap-2">
                  <strong className="text-sm text-foreground">{item.title}</strong>
                  {!item.readAt && <span aria-label="غير مقروء" className="mt-1 size-2 shrink-0 rounded-full bg-primary" />}
                </span>
                <span className="mt-1 block text-xs leading-5 text-muted-foreground">{item.body}</span>
                <time className="mt-2 block text-[10px] text-muted-foreground" dateTime={item.createdAt}>
                  {new Intl.DateTimeFormat("ar-DZ", { dateStyle: "medium", timeStyle: "short" }).format(new Date(item.createdAt))}
                </time>
              </span>
            </div>
          </a>
        )) : (
          <p className="p-8 text-center text-sm text-muted-foreground">لا توجد إشعارات بعد.</p>
        )}
      </section>
    </main>
  );
}
