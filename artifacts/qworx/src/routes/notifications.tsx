import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  Bell,
  Clock3,
  Check,
  CheckCheck,
  ClipboardList,
  MessageCircle,
  MoreHorizontal,
  Package,
  Sparkles,
  Truck,
  UsersRound,
  Wrench,
} from "lucide-react";
import { useState } from "react";

import { QworxBottomNav } from "@/components/QworxBottomNav";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { profileImageUrl } from "@/components/ProfileEditor";
import { useI18n } from "@/lib/i18n";
import { useQworxNotifications, useQworxState } from "@/lib/qworx";
import type { QworxNotification } from "@/lib/qworx";

export const Route = createFileRoute("/notifications")({
  head: () => ({
    meta: [
      { title: "الإشعارات — Qworx" },
      { name: "description", content: "آخر مستجدات العمل والطلبات." },
    ],
  }),
  component: NotificationsPage,
});

type ActivityStyle = { icon: typeof Bell; tone: string; label: string };

const activityStyles = {
  message: {
    icon: MessageCircle,
    tone: "bg-violet-100 text-violet-700",
    label: "رسالة",
  },
  order: {
    icon: ClipboardList,
    tone: "bg-amber-100 text-amber-800",
    label: "طلب",
  },
  task: { icon: Wrench, tone: "bg-teal-100 text-teal-800", label: "مهمة" },
  inventory: { icon: Package, tone: "bg-orange-100 text-orange-800", label: "مواد" },
  delivery: { icon: Truck, tone: "bg-sky-100 text-sky-800", label: "نقل" },
  people: { icon: UsersRound, tone: "bg-blue-100 text-blue-800", label: "فريق" },
  reminder: { icon: Clock3, tone: "bg-rose-100 text-rose-800", label: "تذكير" },
  default: { icon: Sparkles, tone: "bg-slate-100 text-slate-700", label: "تحديث" },
} satisfies Record<string, ActivityStyle>;

function activityFor(kind: string): ActivityStyle {
  const value = kind.toLowerCase();
  if (value.includes("debt") || value.includes("reminder")) return activityStyles.reminder;
  if (value.includes("message") || value.includes("conversation")) return activityStyles.message;
  if (value.includes("order") || value.includes("purchase") || value.includes("sewing")) {
    return activityStyles.order;
  }
  if (value.includes("task") || value.includes("work") || value.includes("application")) {
    return activityStyles.task;
  }
  if (value.includes("invite") || value.includes("joined")) return activityStyles.people;
  if (value.includes("inventory") || value.includes("supplier") || value.includes("offer")) {
    return activityStyles.inventory;
  }
  if (value.includes("delivery") || value.includes("transport")) return activityStyles.delivery;
  return activityStyles.default;
}

function relativeTime(value: string, locale: "ar" | "fr" | "en") {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const seconds = Math.round((date.getTime() - Date.now()) / 1000);
  const units: Array<[Intl.RelativeTimeFormatUnit, number]> = [
    ["year", 31_536_000],
    ["month", 2_592_000],
    ["week", 604_800],
    ["day", 86_400],
    ["hour", 3_600],
    ["minute", 60],
  ];
  const localeTag = locale === "ar" ? "ar-DZ-u-nu-latn" : locale === "fr" ? "fr-FR-u-nu-latn" : "en-US-u-nu-latn";
  const formatter = new Intl.RelativeTimeFormat(localeTag, { numeric: "auto" });
  for (const [unit, size] of units) {
    if (Math.abs(seconds) >= size) return formatter.format(Math.round(seconds / size), unit);
  }
  return locale === "ar" ? "الآن" : locale === "fr" ? "À l’instant" : "Just now";
}

function initials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  return (
    words
      .slice(0, 2)
      .map((word) => Array.from(word)[0])
      .join("") || "؟"
  );
}

function NotificationsPage() {
  const { dir, locale } = useI18n();
  const navigate = useNavigate();
  const { notifications, action, isLoading, isError, refetch } = useQworxNotifications();
  const { state } = useQworxState();
  const [error, setError] = useState("");
  const unreadNotifications = notifications.filter((item) => !item.readAt);
  const readNotifications = notifications.filter((item) => !!item.readAt);
  const unread = unreadNotifications.length;

  const markAllRead = async () => {
    if (!unread || action.isPending) return;
    setError("");
    try {
      await action.mutateAsync({ data: { action: "markNotificationsRead", data: {} } });
    } catch {
      setError("تعذر تحديث حالة الإشعارات. حاول مرة أخرى.");
    }
  };

  const markOneRead = async (notificationId: string) => {
    setError("");
    try {
      await action.mutateAsync({
        data: { action: "markNotificationsRead", data: { notificationId } },
      });
      return true;
    } catch {
      setError("تعذر تعليم الإشعار كمقروء. حاول مرة أخرى.");
      return false;
    }
  };

  const openNotification = async (item: QworxNotification) => {
    if (!item.readAt && !(await markOneRead(item.id))) return;
    try {
      const target = new URL(item.href, window.location.origin);
      if (target.origin !== window.location.origin) throw new Error("External notification link");
      await navigate({ to: `${target.pathname}${target.search}${target.hash}` as never });
    } catch {
      setError("رابط الإشعار غير صالح.");
    }
  };

  const actorAvatar = (actorName: string) => {
    const normalized = actorName.trim().toLocaleLowerCase();
    const profile = state?.profileDirectory?.find(
      (entry) => entry.name.trim().toLocaleLowerCase() === normalized && !!entry.avatarUrl,
    );
    return profile?.avatarUrl ? profileImageUrl(profile.avatarUrl) : "";
  };

  const renderItem = (item: QworxNotification) => {
    const event = activityFor(item.kind);
    const ActivityIcon = event.icon;
    const avatar = actorAvatar(item.actorName);
    return (
      <article
        key={item.id}
        data-testid={`notification-${item.id}`}
        className={`group relative flex items-center gap-3 px-3.5 py-3 transition-colors sm:px-4 ${
          item.readAt ? "bg-card hover:bg-surface" : "bg-sky-50/80 hover:bg-sky-100/70"
        }`}
      >
        <button
          type="button"
          onClick={() => void openNotification(item)}
          aria-label={`${item.actorName}: ${item.title}`}
          data-testid={`button-open-notification-${item.id}`}
          className="absolute inset-0 z-0 rounded-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
        />
        <span className="relative z-[1] flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border/70 bg-card text-xs font-extrabold text-foreground pointer-events-none">
          {avatar ? (
            <img src={avatar} alt="" className="size-full object-cover" />
          ) : (
            initials(item.actorName)
          )}
        </span>
        <span
          className={`relative z-[1] flex size-7 shrink-0 items-center justify-center rounded-full ${event.tone} pointer-events-none`}
        >
          <ActivityIcon className="size-3.5" />
        </span>
        <span className="relative z-[1] min-w-0 flex-1 pointer-events-none">
          <span className="flex min-w-0 items-center gap-1.5">
            {!item.readAt ? <span className="size-1.5 shrink-0 rounded-full bg-sky-600" /> : null}
            <strong className="truncate text-[13px] font-extrabold leading-5 text-foreground">
              {item.actorName}
            </strong>
            <span
              className={`shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-bold ${event.tone}`}
            >
              {event.label}
            </span>
          </span>
          <span className="mt-0.5 block truncate text-[12px] leading-[1.55] text-foreground/80">
            {item.title}
          </span>
          {item.body ? (
            <span className="mt-0.5 block truncate text-[11px] leading-[1.5] text-muted-foreground">
              {item.body}
            </span>
          ) : null}
          <time
            className="mt-1 block text-[10px] font-medium text-muted-foreground"
            dateTime={item.createdAt}
            title={new Intl.DateTimeFormat("ar-DZ-u-nu-latn", {
              dateStyle: "medium",
              timeStyle: "short",
            }).format(new Date(item.createdAt))}
          >
            {relativeTime(item.createdAt, locale)}
          </time>
        </span>
        {!item.readAt ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label="خيارات الإشعار"
                data-testid={`button-notification-menu-${item.id}`}
                onClick={(event) => event.stopPropagation()}
                className="relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full text-muted-foreground transition hover:bg-white/80 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <MoreHorizontal className="size-[18px]" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-40 rounded-xl">
              <DropdownMenuItem
                disabled={action.isPending}
                onSelect={() => void markOneRead(item.id)}
                data-testid={`button-mark-notification-read-${item.id}`}
                className="gap-2 text-xs font-semibold"
              >
                <Check className="size-4" />
                تعليم كمقروء
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ) : (
          <span className="relative z-[1] flex size-8 shrink-0 items-center justify-center text-slate-300 pointer-events-none">
            <Check className="size-4" />
          </span>
        )}
      </article>
    );
  };

  return (
    <main
      dir={dir}
      className="mx-auto min-h-[100dvh] max-w-md bg-background px-4 pb-28 pt-7 sm:px-5 sm:pt-9"
    >
      <header className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            to="/"
            aria-label="العودة للرئيسية"
            data-testid="link-notifications-home"
            className="flex size-9 items-center justify-center rounded-full border border-border bg-card text-foreground transition hover:bg-surface"
          >
            <span className="text-lg leading-none rtl:rotate-180">‹</span>
          </Link>
          <div>
            <p className="mb-0.5 text-[10px] font-bold tracking-[0.14em] text-muted-foreground">
              تحديثات العمل
            </p>
            <h1 className="text-[23px] font-extrabold leading-tight tracking-tight text-foreground">
              الإشعارات
            </h1>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void markAllRead().catch(() => undefined)}
          disabled={!unread || action.isPending}
          data-testid="button-mark-all-notifications-read"
          className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-border bg-card px-2.5 text-[10px] font-bold text-foreground transition hover:bg-surface disabled:cursor-not-allowed disabled:opacity-40"
        >
          <CheckCheck className="size-3.5" />
          تعليم الكل كمقروء
        </button>
      </header>

      <div className="mt-5 flex items-center justify-between rounded-2xl border border-border/70 bg-card px-4 py-3 shadow-[0_3px_16px_rgba(27,40,52,0.035)]">
        <div className="flex items-center gap-3">
          <span className="flex size-9 items-center justify-center rounded-xl bg-surface text-foreground">
            <Bell className="size-4" />
          </span>
          <div>
            <p className="text-xs font-extrabold text-foreground">ملخص العمل</p>
            <p className="mt-0.5 text-[10px] text-muted-foreground">التحديثات التي تحتاج انتباهك</p>
          </div>
        </div>
        <span className="rounded-full bg-sky-50 px-2.5 py-1 text-[10px] font-bold text-sky-800">
          {unread} جديد
        </span>
      </div>

      {error ? (
        <p
          role="alert"
          className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800"
        >
          {error}
        </p>
      ) : null}

      {isError ? (
        <section className="mt-5 rounded-2xl border border-border bg-card px-5 py-8 text-center">
          <p className="text-sm font-bold text-foreground">تعذر تحميل الإشعارات</p>
          <p className="mt-1.5 text-xs text-muted-foreground">تحقق من الاتصال ثم حاول مرة أخرى.</p>
          <button
            type="button"
            onClick={() => void refetch()}
            data-testid="button-retry-notifications"
            className="mt-4 rounded-xl bg-foreground px-4 py-2.5 text-xs font-bold text-background"
          >
            إعادة المحاولة
          </button>
        </section>
      ) : isLoading ? (
        <section
          aria-label="جارٍ تحميل الإشعارات"
          className="mt-5 overflow-hidden rounded-2xl border border-border bg-card"
        >
          <div className="border-b border-border px-4 py-3">
            <div className="h-3 w-24 animate-pulse rounded-full bg-sky-100" />
          </div>
          {[0, 1, 2, 3].map((row) => (
            <div
              key={row}
              className="flex items-center gap-3 border-b border-border px-4 py-3 last:border-0"
            >
              <div className="size-10 animate-pulse rounded-full bg-slate-100" />
              <div className="size-7 animate-pulse rounded-full bg-sky-100" />
              <div className="flex-1 space-y-2">
                <div className="h-3 w-2/5 animate-pulse rounded-full bg-slate-100" />
                <div className="h-3 w-4/5 animate-pulse rounded-full bg-slate-100" />
                <div className="h-2 w-1/4 animate-pulse rounded-full bg-slate-100" />
              </div>
            </div>
          ))}
        </section>
      ) : notifications.length ? (
        <div className="mt-5 space-y-5">
          {unreadNotifications.length ? (
            <section
              aria-labelledby="notifications-new-heading"
              className="overflow-hidden rounded-2xl border border-sky-100 bg-card shadow-[0_4px_20px_rgba(27,40,52,0.035)]"
            >
              <div className="flex items-center justify-between border-b border-sky-100 bg-sky-50/70 px-4 py-3">
                <h2
                  id="notifications-new-heading"
                  className="text-xs font-extrabold text-foreground"
                >
                  جديد
                </h2>
                <span className="text-[10px] font-semibold text-sky-800">{unread} غير مقروء</span>
              </div>
              <div className="divide-y divide-sky-100/80">
                {unreadNotifications.map(renderItem)}
              </div>
            </section>
          ) : null}
          {readNotifications.length ? (
            <section
              aria-labelledby="notifications-earlier-heading"
              className="overflow-hidden rounded-2xl border border-border bg-card shadow-[0_4px_20px_rgba(27,40,52,0.025)]"
            >
              <div className="border-b border-border bg-surface/70 px-4 py-3">
                <h2
                  id="notifications-earlier-heading"
                  className="text-xs font-extrabold text-foreground"
                >
                  سابقاً
                </h2>
              </div>
              <div className="divide-y divide-border">{readNotifications.map(renderItem)}</div>
            </section>
          ) : null}
        </div>
      ) : (
        <section className="mt-5 rounded-2xl border border-border bg-card px-6 py-10 text-center shadow-[0_4px_20px_rgba(27,40,52,0.025)]">
          <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-surface text-muted-foreground">
            <Bell className="size-6" />
          </span>
          <h2 className="mt-4 text-sm font-extrabold text-foreground">كل شيء هادئ هنا</h2>
          <p className="mx-auto mt-1.5 max-w-[240px] text-xs leading-5 text-muted-foreground">
            ستظهر هنا تحديثات الطلبات والرسائل والعمل فور وصولها.
          </p>
          <Link
            to="/"
            data-testid="link-empty-notifications-home"
            className="mt-5 inline-flex items-center justify-center rounded-xl bg-foreground px-4 py-2.5 text-xs font-bold text-background"
          >
            العودة إلى الرئيسية
          </Link>
        </section>
      )}

      <QworxBottomNav active="notifications" />
    </main>
  );
}
