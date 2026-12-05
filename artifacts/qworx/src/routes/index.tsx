import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useAuth } from "@clerk/react";
import { ChevronRight, ClipboardList, Flame, LoaderCircle, Ruler, Store, TriangleAlert } from "lucide-react";

import { ProfessionalFeed } from "@/components/ProfessionalFeed";
import { ArtisanHomeScreen } from "@/components/ArtisanExperience";
import { profileImageUrl } from "@/components/ProfileEditor";
import { useQworxFeedFilter } from "@/components/QworxHeader";
import { QworxBottomNav } from "@/components/QworxBottomNav";
import { useI18n } from "@/lib/i18n";
import { useProfession } from "@/lib/profession";
import { useQworxState, type QworxSewingOrder, type QworxWorkshopOrder } from "@/lib/qworx";
import { orders, stageColor, stageKey, type Order, type Urgency } from "@/lib/orders";
import { isOpenWorkshopOrderStatus } from "@/lib/workshop-order-status";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Qworx — Morning Overview for Your Workshop" },
      {
        name: "description",
        content:
          "Qworx shows a furniture workshop owner which orders need attention, which are urgent and where production stands — in one calm screen.",
      },
      { property: "og:title", content: "Qworx — Morning Overview for Your Workshop" },
      {
        property: "og:description",
        content: "See urgent orders, current production stages and delivery days at a glance.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HomeScreen,
});

function UrgencyBadge({ urgency }: { urgency: Urgency }) {
  const { t } = useI18n();
  if (!urgency) return null;
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-urgent px-2 py-[3px] text-[11px] font-semibold text-urgent-foreground">
      {urgency === "urgent" ? <Flame className="size-3" /> : <TriangleAlert className="size-3" />}
      {t(urgency === "urgent" ? "badge.urgent" : "badge.tomorrow")}
    </span>
  );
}

function OrderCard({ order }: { order: Order }) {
  const { t } = useI18n();
  const remaining =
    order.daysLeft === 0
      ? t("days.today")
      : order.daysLeft === 1
        ? t("days.leftOne")
        : t("days.left", { count: order.daysLeft });

  return (
    <Link
      to="/orders/$orderId"
      params={{ orderId: order.id }}
      className="block rounded-2xl bg-card px-4 py-3 transition-transform duration-200 ease-out active:scale-[0.99]"
      style={{ boxShadow: "var(--shadow-soft)" }}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <p className="truncate text-[15px] font-bold text-foreground">{order.sofa}</p>
            <UrgencyBadge urgency={order.urgency} />
          </div>
          <div className="mt-1 flex items-center gap-3 text-[12.5px] text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <span className={`size-1.5 rounded-full ${stageColor[order.stage]}`} />
              {t(stageKey[order.stage])}
            </span>
            <span>{t(order.dayKey)}</span>
            {order.daysLeft <= 7 && (
              <span className="font-semibold text-foreground">{remaining}</span>
            )}
          </div>
        </div>
        <ChevronRight className="size-4 shrink-0 text-muted-foreground rtl:rotate-180" />
      </div>
    </Link>
  );
}

function HomeScreen() {
  const { t, dir } = useI18n();
  const { profession, ready: professionReady, clearProfession } = useProfession();
  const { isLoaded: authLoaded, isSignedIn } = useAuth();
  const navigate = useNavigate();
  const { feedFilter } = useQworxFeedFilter();
  const { state: accountState, isLoading: accountLoading, isError: accountError } = useQworxState();

  useEffect(() => {
    if (!authLoaded) return;
    if (!isSignedIn) {
      clearProfession();
      void navigate({ to: "/onboarding", replace: true });
      return;
    }
    if (accountError) {
      clearProfession();
      void navigate({ to: "/onboarding", replace: true });
      return;
    }
    if (!accountLoading && (!accountState || !accountState.profile?.role)) {
      clearProfession();
      void navigate({ to: "/onboarding", replace: true });
    }
  }, [
    accountError,
    accountLoading,
    accountState,
    authLoaded,
    clearProfession,
    isSignedIn,
    navigate,
  ]);

  useEffect(() => {
    if (!professionReady) return;
    if (!profession) navigate({ to: "/onboarding" });
    else if (profession === "transporter") navigate({ to: "/transporter/trips" });
  }, [professionReady, profession, navigate]);

  useEffect(() => {
    if (!authLoaded || !isSignedIn || (professionReady && !accountLoading)) return;
    const timeout = window.setTimeout(() => {
      clearProfession();
      void navigate({ to: "/onboarding", replace: true });
    }, 4_000);
    return () => window.clearTimeout(timeout);
  }, [accountLoading, authLoaded, clearProfession, isSignedIn, navigate, professionReady]);

  // Keep the guest entry screen usable immediately; do not wait for local role
  // storage or the authenticated account query before showing sign-in options.
  if (!authLoaded || !isSignedIn) {
    return (
      <main dir="rtl" className="mx-auto flex min-h-[100dvh] max-w-md flex-col bg-background px-5 pb-8 pt-8">
        <img
          src="/qworx-icon-B2-scene.svg"
          alt=""
          width={220}
          height={220}
          className="mx-auto mb-7 block h-auto w-[220px]"
        />
        <header className="text-center">
          <h1 className="text-[27px] font-extrabold leading-tight tracking-tight text-foreground">
            أهلاً بك في Qworx
          </h1>
          <p className="mx-auto mt-2 max-w-sm text-[14px] leading-relaxed text-muted-foreground">
            إدارة الورشات والطلبات والنقل ومعارض الأثاث في مكان واحد.
          </p>
        </header>
        <div className="mt-8 grid gap-3">
          <Link
            to="/sign-up"
            className="flex h-12 w-full items-center justify-center rounded-xl bg-foreground px-5 text-sm font-bold text-background shadow-sm"
          >
            إنشاء حساب جديد
          </Link>
          <Link
            to="/sign-in"
            className="flex h-12 w-full items-center justify-center rounded-xl border border-border bg-card px-5 text-sm font-bold text-foreground"
          >
            تسجيل الدخول
          </Link>
        </div>
        <div className="mt-auto pt-10 text-center">
          <Link
            to="/workshop-gallery"
            className="inline-flex min-h-10 items-center justify-center px-3 text-sm font-semibold text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          >
            تصفح المعارض والورشات كزائر
          </Link>
        </div>
      </main>
    );
  }

  if (!professionReady) {
    return (
      <div dir={dir} className="flex min-h-[70dvh] items-center justify-center bg-background">
        <div role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
          <LoaderCircle className="size-4 animate-spin" />
          <span>جارٍ تجهيز الصفحة...</span>
        </div>
      </div>
    );
  }
  if (profession === "transporter") return null;

  return profession === "supplier" ? (
    <SupplierHomeFeedScreen />
  ) : profession === "workshopOwner" ? (
    <WorkshopOwnerHome />
  ) : profession === "sewing" ? (
    <SewingWorkshopHome />
  ) : profession === "showroom" ? (
    <ShowroomHomeFeedScreen />
  ) : profession === "worker" ? (
    <ArtisanHomeScreen />
  ) : (
    <div dir={dir} className="min-h-screen bg-background">
      <main className="mx-auto max-w-md px-5 pb-32">
        <section className="mt-5">
          <div className="flex items-baseline justify-between">
            <h2 className="text-[17px] font-bold text-foreground">{t("home.orders")}</h2>
          </div>
          <div className="mt-4 space-y-2.5">
            {orders.map((order) => (
              <OrderCard key={order.id} order={order} />
            ))}
          </div>
        </section>

        <ProfessionalFeed feedFilter={feedFilter} />
      </main>

      <QworxBottomNav active="home" />
    </div>
  );
}

function WorkshopOwnerHome() {
  const { dir } = useI18n();
  const { feedFilter } = useQworxFeedFilter();
  const { state, isLoading, isError, refetch } = useQworxState();
  const [copiedTrackingId, setCopiedTrackingId] = useState("");
  const [trackingCopyErrorId, setTrackingCopyErrorId] = useState("");
  const orders = state?.workshopOrders ?? [];
  const status: Record<QworxWorkshopOrder["status"], string> = {
    available: "متاحة",
    reserved: "محجوزة",
    inProgress: "قيد التنفيذ",
    completed: "منجزة",
    cancelled: "ملغاة",
    closed: "مغلقة",
  };
  const money = (value: string | number) =>
    new Intl.NumberFormat("ar-DZ-u-nu-latn", { maximumFractionDigits: 2 }).format(Number(value) || 0);
  const copyTracking = async (order: QworxWorkshopOrder) => {
    if (!order.trackingToken) return;
    try {
      await navigator.clipboard.writeText(
        `${window.location.origin}/orders/track/${order.trackingToken}`,
      );
      setCopiedTrackingId(order.id);
      setTrackingCopyErrorId("");
      window.setTimeout(() => setCopiedTrackingId(""), 2200);
    } catch {
      setTrackingCopyErrorId(order.id);
      setCopiedTrackingId("");
      window.setTimeout(() => setTrackingCopyErrorId(""), 3000);
    }
  };
  return (
    <div dir={dir} className="min-h-[100dvh] bg-background">
      <main className="mx-auto max-w-2xl px-4 pb-32 pt-5 sm:px-6">
        <header className="rounded-[1.75rem] bg-primary px-5 py-6 text-primary-foreground">
          <p className="text-xs font-semibold text-primary-foreground/70">نظرة الورشة اليوم</p>
          <h1 className="mt-2 text-2xl font-extrabold">{state?.workshop?.name || "ورشتك"}</h1>
          <div className="mt-5 flex flex-wrap items-end justify-between gap-3">
            <div>
              <span className="block text-3xl font-extrabold">
                {orders.filter((order) => isOpenWorkshopOrderStatus(order.status)).length}
              </span>
              <span className="text-xs text-primary-foreground/75">طلبات ما زالت مفتوحة</span>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                to="/management/orders"
                className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-background px-3 text-xs font-bold text-foreground"
                data-testid="link-home-manage-orders"
              >
                إدارة الطلبيات <ChevronRight className="size-4 rtl:rotate-180" />
              </Link>
              <Link
                to="/management/models"
                onClick={() => window.sessionStorage.setItem("qworx.open-salon-calculator", "true")}
                className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-primary-foreground/30 bg-primary-foreground/10 px-3 text-xs font-bold text-primary-foreground"
                data-testid="link-home-size-calculator"
              >
                <Ruler className="size-4" /> حاسبة المقاسات
              </Link>
            </div>
          </div>
        </header>
        <section className="mt-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-extrabold">طلبات الورشة</h2>
            <Link
              to="/management/orders"
              className="text-xs font-bold text-primary"
              data-testid="link-home-all-orders"
            >
              عرض الكل
            </Link>
          </div>
          <div className="mt-3 space-y-3">
            {isLoading ? (
              <>
                <div className="h-32 animate-pulse rounded-2xl bg-card" />
                <div className="h-32 animate-pulse rounded-2xl bg-card" />
              </>
            ) : isError ? (
              <div className="rounded-2xl border border-border bg-card p-5 text-center">
                <p className="text-sm font-bold">تعذر تحميل طلبات الورشة</p>
                <button
                  onClick={() => void refetch()}
                  className="mt-3 rounded-lg border border-border px-4 py-2 text-xs font-bold"
                  data-testid="button-home-retry-orders"
                >
                  إعادة المحاولة
                </button>
              </div>
            ) : orders.length ? (
              orders.slice(0, 6).map((order) => (
                <article
                  key={order.id}
                  className="rounded-2xl border border-border bg-card p-4 shadow-sm"
                  data-testid={`card-home-workshop-order-${order.id}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="truncate text-sm font-extrabold">{order.title}</h3>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {order.customerName} · {order.modelName || order.specialty}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold ${order.status === "completed" ? "bg-emerald-50 text-emerald-800" : order.status === "cancelled" || order.status === "closed" ? "bg-surface text-muted-foreground" : order.priority === "urgent" ? "bg-amber-50 text-amber-900" : "bg-surface text-secondary-foreground"}`}
                    >
                      {status[order.status]}
                      {order.priority === "urgent" && isOpenWorkshopOrderStatus(order.status)
                        ? " · عاجلة"
                        : ""}
                    </span>
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-surface p-3 text-xs">
                    <span className="text-muted-foreground">الكمية</span>
                    <strong>
                      {money(order.quantity)} {order.productUnit || "قطعة"}
                    </strong>
                    <span className="text-muted-foreground">الإجمالي</span>
                    <strong>{money(order.totalAmount || 0)} دج</strong>
                    <span className="text-muted-foreground">العربون</span>
                    <strong>{money(order.depositAmount || 0)} دج</strong>
                    <span className="text-muted-foreground">المتبقي</span>
                    <strong>
                      {money(Number(order.totalAmount || 0) - Number(order.depositAmount || 0))} دج
                    </strong>
                  </div>
                  {order.customerPhone && (
                    <p className="mt-2 text-xs text-muted-foreground" dir="ltr">
                      {order.customerPhone}
                    </p>
                  )}
                  {order.customerAddress && (
                    <p className="mt-1 text-xs text-muted-foreground">{order.customerAddress}</p>
                  )}
                  <p className="mt-2 text-xs text-muted-foreground">
                    {order.shape || "الشكل غير محدد"}
                    {order.dimensions ? ` · ${order.dimensions}` : ""} · {order.specialty}
                  </p>
                  {order.deliveryDate && (
                    <p className="mt-1 text-xs text-muted-foreground">
                      التسليم:{" "}
                      {new Intl.DateTimeFormat("ar-DZ-u-nu-latn", {
                        dateStyle: "medium",
                        timeZone: "Africa/Algiers",
                      }).format(new Date(`${order.deliveryDate}T12:00:00Z`))}
                    </p>
                  )}
                  {order.materials?.length ? (
                    <ul className="mt-2 space-y-1 border-t border-border pt-2 text-[11px] text-muted-foreground">
                      {order.materials.map((material, index) => {
                        const stock = state?.inventory?.find(
                          (item) => item.id === material.inventoryItemId,
                        );
                        return (
                          <li
                            key={`${material.inventoryItemId}-${index}`}
                            className="flex justify-between gap-2"
                          >
                            <span>
                              {material.itemName} · {money(material.quantity)} {material.unit}
                            </span>
                            <span
                              className={
                                material.deducted
                                  ? "font-semibold text-emerald-800"
                                  : "text-muted-foreground"
                              }
                            >
                              {material.deducted
                                ? "تم الصرف"
                                : `متوفر ${money(stock?.quantity ?? 0)}`}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  ) : null}
                  {order.notes && (
                    <p className="mt-2 whitespace-pre-wrap text-xs leading-5 text-secondary-foreground">
                      ملاحظات التنفيذ: {order.notes}
                    </p>
                  )}
                  {order.workerId && (
                    <p className="mt-2 text-xs text-muted-foreground">
                      الحرفي:{" "}
                      {state?.relations?.find((relation) => relation.profile?.id === order.workerId)
                        ?.profile?.name || "مرتبط بالطلبية"}
                    </p>
                  )}
                  {order.trackingToken && (
                    <button
                      type="button"
                      onClick={() => void copyTracking(order)}
                      className="mt-3 rounded-lg border border-border px-3 py-2 text-[11px] font-bold"
                      data-testid={`button-home-copy-tracking-${order.id}`}
                    >
                      {copiedTrackingId === order.id
                        ? "تم نسخ رابط الزبون"
                        : trackingCopyErrorId === order.id
                          ? "تعذر النسخ؛ افتح الإدارة لإعادة المحاولة"
                          : "نسخ رابط تتبع الزبون"}
                    </button>
                  )}
                </article>
              ))
            ) : (
              <div className="rounded-2xl border border-dashed border-border bg-card px-5 py-9 text-center">
                <ClipboardList className="mx-auto size-7 text-muted-foreground" />
                <p className="mt-2 text-sm font-bold">لا توجد طلبيات في السجل</p>
                <Link
                  to="/management/orders"
                  className="mt-3 inline-flex rounded-xl bg-foreground px-4 py-2.5 text-xs font-bold text-background"
                  data-testid="link-home-create-order"
                >
                  إضافة أول طلبية
                </Link>
              </div>
            )}
          </div>
        </section>
        <ProfessionalFeed feedFilter={feedFilter} />
      </main>
      <QworxBottomNav active="home" />
    </div>
  );
}

function SewingWorkshopHome() {
  const { dir } = useI18n();
  const { feedFilter } = useQworxFeedFilter();
  const { state, isLoading, isError, refetch } = useQworxState();
  const orders = state?.sewingOrders ?? [];
  const formatDate = (value: string | null) =>
    value
      ? new Intl.DateTimeFormat("ar-DZ-u-nu-latn", {
          dateStyle: "medium",
          timeZone: "Africa/Algiers",
        }).format(new Date(`${value}T12:00:00Z`))
      : "غير محدد";

  const stageLabel = (order: QworxSewingOrder) => {
    if (order.status === "completed" || order.currentStage === "completed") {
      return "جاهز للتسليم";
    }
    if (order.status === "awaitingAcceptance") return "بانتظار موافقة ورشة الخياطة";
    if (order.status === "awaitingFabric") return "بانتظار استلام القماش";
    if (order.currentStage === "cutting") return "المرحلة 1 · التفصيل (الفصّال)";
    if (order.currentStage === "padding" && order.requiresPadding) {
      return "المرحلة 2 · التبناج / البلاكاج (عامل التبناج)";
    }
    return "المرحلة 3 · الخياطة (الخياط)";
  };

  const statusLabel = (order: QworxSewingOrder) => {
    if (order.status === "completed" || order.currentStage === "completed") {
      return "جاهز للتسليم";
    }
    if (order.status === "awaitingAcceptance") return "بانتظار الموافقة";
    if (order.status === "awaitingFabric") return "بانتظار القماش";
    return order.status === "reserved" ? "قيد التنفيذ" : "متاحة للحجز";
  };

  const currentWorker = (order: QworxSewingOrder) =>
    order.steps.find(
      (step) =>
        step.stage === order.currentStage && step.status === "reserved" && Boolean(step.workerName),
    )?.workerName ??
    order.steps.find((step) => step.stage === order.currentStage && Boolean(step.workerName))
      ?.workerName;

  return (
    <div dir={dir} className="min-h-[100dvh] bg-background">
      <main className="mx-auto max-w-2xl space-y-5 px-4 pb-32 pt-5 sm:px-6">
        <header className="rounded-[1.75rem] bg-primary px-5 py-6 text-primary-foreground">
          <p className="text-xs font-semibold text-primary-foreground/70">
            نظرة ورشة الخياطة اليوم
          </p>
          <h1 className="mt-2 text-2xl font-extrabold">
            {state?.workshop?.name || state?.profile?.storeName || state?.profile?.name || "ورشتك"}
          </h1>
          <p className="mt-3 text-sm text-primary-foreground/80">
            {orders.filter((order) => isOpenWorkshopOrderStatus(order.status)).length} طلبيات قيد المتابعة
          </p>
        </header>

        <section data-testid="section-home-sewing-orders">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-extrabold">طلبيات الخياطة</h2>
            <Link
              to="/sewing"
              search={{ tab: "orders" }}
              className="text-xs font-bold text-primary"
              data-testid="link-home-sewing-orders"
            >
              إدارة الطلبيات
            </Link>
          </div>

          <div className="mt-3 space-y-3">
            {isLoading ? (
              <>
                <div className="h-36 animate-pulse rounded-2xl bg-card" />
                <div className="h-36 animate-pulse rounded-2xl bg-card" />
              </>
            ) : isError ? (
              <div className="rounded-2xl border border-border bg-card p-5 text-center">
                <p className="text-sm font-bold">تعذر تحميل طلبيات الخياطة</p>
                <button
                  type="button"
                  onClick={() => void refetch()}
                  className="mt-3 rounded-lg border border-border px-4 py-2 text-xs font-bold"
                  data-testid="button-home-sewing-retry"
                >
                  إعادة المحاولة
                </button>
              </div>
            ) : orders.length ? (
              orders.slice(0, 6).map((order) => {
                const worker = order.status === "reserved" ? currentWorker(order) : undefined;
                return (
                  <article
                    key={order.id}
                    className="space-y-3 rounded-2xl border border-border bg-card p-4 shadow-sm"
                    data-testid={`card-home-sewing-order-${order.id}`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="truncate text-sm font-extrabold">
                          {order.modelName || order.title}
                        </h3>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {order.shape || "الشكل غير محدد"} ·{" "}
                          {order.dimensions || "المقاس غير محدد"} · {order.quantity} قطعة
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold ${
                          order.status === "completed"
                            ? "bg-emerald-50 text-emerald-800"
                            : order.status === "awaitingAcceptance" ||
                                order.status === "awaitingFabric"
                              ? "bg-amber-50 text-amber-900"
                              : "bg-surface text-secondary-foreground"
                        }`}
                      >
                        {statusLabel(order)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="rounded-lg bg-primary/10 px-2.5 py-1.5 font-bold text-primary">
                        {stageLabel(order)}
                      </span>
                      {worker ? (
                        <span
                          className="rounded-lg bg-surface px-2.5 py-1.5 font-semibold"
                          data-testid={`text-home-sewing-worker-${order.id}`}
                        >
                          حجزها: {worker}
                        </span>
                      ) : order.status === "available" ? (
                        <span className="text-muted-foreground">
                          لم يحجز المرحلة الحالية أحد بعد
                        </span>
                      ) : null}
                    </div>

                    <div className="flex flex-wrap gap-x-4 gap-y-1 border-t border-border pt-2 text-[10px] text-muted-foreground">
                      <span>
                        {order.requiresPadding
                          ? "المراحل: التفصيل (الفصّال) ← التبناج / البلاكاج (العامل) ← الخياطة (الخياط)"
                          : "المراحل: التفصيل (الفصّال) ← الخياطة (الخياط)"}
                      </span>
                      {order.deliveryDate ? (
                        <span>التسليم: {formatDate(order.deliveryDate)}</span>
                      ) : null}
                    </div>
                  </article>
                );
              })
            ) : (
              <div className="rounded-2xl border border-dashed border-border bg-card px-5 py-8 text-center">
                <ClipboardList className="mx-auto size-7 text-muted-foreground" />
                <p className="mt-2 text-sm font-bold">لا توجد طلبيات خياطة بعد</p>
                <Link
                  to="/sewing"
                  search={{ tab: "orders" }}
                  className="mt-3 inline-flex rounded-xl bg-foreground px-4 py-2.5 text-xs font-bold text-background"
                >
                  فتح طلبيات الخياطة
                </Link>
              </div>
            )}
          </div>
        </section>

        <ProfessionalFeed feedFilter={feedFilter} />
      </main>
      <QworxBottomNav active="home" />
    </div>
  );
}

function SupplierHomeFeedScreen() {
  const { dir } = useI18n();
  const { feedFilter } = useQworxFeedFilter();
  return (
    <div dir={dir} className="min-h-screen bg-background">
      <main className="mx-auto max-w-md px-5 pb-28">
        <ProfessionalFeed feedFilter={feedFilter} />
      </main>
      <QworxBottomNav active="home" />
    </div>
  );
}

function ShowroomHomeFeedScreen() {
  const { dir } = useI18n();
  const { state } = useQworxState();
  const wholesaleProfiles = (state?.profileDirectory ?? []).filter((profile) =>
    ["workshopOwner", "sewing", "showroom"].includes(profile.role),
  );
  return (
    <div dir={dir} className="min-h-[100dvh] bg-background">
      <main className="mx-auto max-w-md px-4 pb-32 pt-5">
        <header className="mb-5 rounded-3xl bg-primary p-5 text-primary-foreground">
          <p className="text-xs font-semibold text-primary-foreground/75">مساحة عمل المعرض</p>
          <h1 className="mt-1 text-xl font-extrabold">عروض الجملة ومجتمع الأثاث</h1>
          <p className="mt-2 text-xs leading-5 text-primary-foreground/80">
            تابع تشكيلات الورشات والمعارض ومقاطع العمل المهنية.
          </p>
        </header>
        <section className="mb-6" data-testid="section-showroom-wholesale-profiles">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-extrabold">ورشات ومعارض للشراكة بالجملة</h2>
            <Link to="/search" className="text-[11px] font-bold text-primary">
              استكشاف
            </Link>
          </div>
          {wholesaleProfiles.length ? (
            <div className="flex gap-3 overflow-x-auto pb-2">
              {wholesaleProfiles.slice(0, 12).map((profile) => (
                <Link
                  key={profile.id}
                  to="/profiles/$profileId"
                  params={{ profileId: profile.id }}
                  search={{ role: profile.role }}
                  data-testid={`link-showroom-wholesale-profile-${profile.id}`}
                  className="w-44 shrink-0 rounded-2xl border border-border bg-card p-3"
                >
                  <span className="flex items-center gap-2">
                    {profile.avatarUrl ? (
                      <img
                        src={profileImageUrl(profile.avatarUrl)}
                        alt=""
                        className="size-10 rounded-full object-cover"
                      />
                    ) : (
                      <span className="flex size-10 items-center justify-center rounded-full bg-surface">
                        <Store className="size-4 text-primary" />
                      </span>
                    )}
                    <span className="min-w-0">
                      <strong className="block truncate text-xs">{profile.name}</strong>
                      <span className="block text-[10px] text-muted-foreground">
                        {profile.role === "showroom" ? "معرض أثاث" : "ورشة إنتاج"}
                      </span>
                    </span>
                  </span>
                  <span className="mt-2 block truncate text-[10px] text-muted-foreground">
                    {profile.city || "موقع غير محدد"}
                  </span>
                </Link>
              ))}
            </div>
          ) : (
            <p className="rounded-2xl border border-dashed border-border bg-card p-4 text-xs text-muted-foreground">
              ستظهر هنا الورشات والمعارض المتاحة للشراكة.
            </p>
          )}
        </section>
        <section aria-label="منشورات مجتمع المعارض">
          <h2 className="mb-2 text-sm font-extrabold">المنشورات والعروض والفيديوهات</h2>
          <ProfessionalFeed />
        </section>
      </main>
      <QworxBottomNav active="home" />
    </div>
  );
}
