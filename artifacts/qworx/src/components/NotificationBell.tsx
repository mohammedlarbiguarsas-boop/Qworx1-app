import { Bell, CheckCheck, X } from "lucide-react";
import { useState } from "react";
import { useRouterState } from "@tanstack/react-router";

import { useQworxNotifications, useQworxState } from "@/lib/qworx";

export function NotificationBell() {
  const pathname = useRouterState({ select: (router) => router.location.pathname });
  const { state } = useQworxState();
  const { notifications, action, isLoading } = useQworxNotifications();
  const [open, setOpen] = useState(false);
  const role = state?.profile?.role;
  const unread = notifications.filter((item) => !item.readAt).length;

  if (pathname === "/profile" || (role !== "worker" && role !== "workshopOwner")) return null;

  const showNotifications = () => {
    setOpen((current) => !current);
    if (!open && unread) {
      void action.mutateAsync({ data: { action: "markNotificationsRead", data: {} } }).catch(() => undefined);
    }
  };

  return (
    <div dir="rtl" className="fixed end-4 top-4 z-50">
      <button
        type="button"
        onClick={showNotifications}
        aria-label={`الإشعارات غير المقروءة: ${unread}`}
        aria-expanded={open}
        className="relative flex size-11 items-center justify-center rounded-full border border-border bg-card text-foreground shadow-lg"
      >
        <Bell className="size-5" />
        {unread > 0 && (
          <span className="absolute -end-1 -top-1 flex min-w-5 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold leading-5 text-white">
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </button>

      {open && (
        <section aria-label="مركز الإشعارات" className="absolute end-0 top-14 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-border bg-card shadow-xl">
          <header className="flex items-center justify-between border-b border-border px-4 py-3">
            <div>
              <h2 className="font-bold text-foreground">الإشعارات</h2>
              <p className="text-xs text-muted-foreground">{unread} غير مقروء</p>
            </div>
            <div className="flex items-center gap-1">
              {unread > 0 && <CheckCheck aria-label="تم تعليمها كمقروءة" className="size-4 text-primary" />}
              <button type="button" aria-label="إغلاق الإشعارات" onClick={() => setOpen(false)} className="rounded-lg p-2 text-muted-foreground hover:bg-surface">
                <X className="size-4" />
              </button>
            </div>
          </header>
          <div className="max-h-[min(70vh,28rem)] overflow-y-auto">
            {isLoading ? (
              <p className="p-5 text-center text-sm text-muted-foreground">جارٍ تحميل الإشعارات…</p>
            ) : notifications.length ? notifications.map((item) => (
              <a key={item.id} href={item.href} onClick={() => setOpen(false)} className={`block border-b border-border px-4 py-3 hover:bg-surface ${item.readAt ? "" : "bg-primary/5"}`}>
                <div className="flex items-start justify-between gap-3">
                  <strong className="text-sm text-foreground">{item.title}</strong>
                  {!item.readAt && <span className="mt-1 size-2 shrink-0 rounded-full bg-primary" />}
                </div>
                <p className="mt-1 text-xs leading-5 text-muted-foreground">{item.body}</p>
                <time className="mt-1 block text-[10px] text-muted-foreground" dateTime={item.createdAt}>
                  {new Intl.DateTimeFormat("ar-DZ", { dateStyle: "short", timeStyle: "short" }).format(new Date(item.createdAt))}
                </time>
              </a>
            )) : (
              <p className="p-6 text-center text-sm text-muted-foreground">لا توجد إشعارات بعد.</p>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
