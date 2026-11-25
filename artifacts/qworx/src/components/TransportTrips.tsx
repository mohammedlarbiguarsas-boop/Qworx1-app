import { useEffect, useMemo, useState, type ReactNode } from "react";
import { ArrowLeftRight, Banknote, Phone, RefreshCw, Truck } from "lucide-react";

import { useQworxState, type QworxTransportTrip } from "@/lib/qworx";
import { TRANSPORT_DIRECTIONS, transportStatusLabel } from "@/lib/transport";

const money = (value: number) => new Intl.NumberFormat("ar-DZ").format(value);
const statusRank: Record<string, number> = { accepted: 0, ready: 1, pickedUp: 2, delivered: 3 };

export function TransportTrips({ initialTab }: { initialTab?: "ledger" }) {
  const { state, action, isLoading, isError, refetch } = useQworxState();
  const [tab, setTab] = useState<"market" | "assigned" | "ledger">(initialTab ?? "market");
  const [outcomes, setOutcomes] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState("");
  const [marketType, setMarketType] = useState<"all" | "daily" | "weekly">("all");
  const [marketDirection, setMarketDirection] = useState("all");
  useEffect(() => {
    setTab(initialTab ?? "market");
  }, [initialTab]);
  const profile = state?.profile;
  const trips = state?.transportTrips ?? [];
  const assigned = trips.filter((t) => t.transporterId === profile?.id && t.status !== "cancelled");
  const market = trips.filter(
    (t) =>
      t.status === "available" &&
      !t.transporterId &&
      (marketType === "all" || t.requestType === marketType) &&
      (marketDirection === "all" || t.direction === marketDirection),
  );
  const done = assigned.filter((t) => t.status === "delivered");
  const visibleTrips =
    tab === "market"
      ? market
      : assigned.filter((t) => tab !== "assigned" || t.status !== "delivered");
  const income = useMemo(
    () =>
      done.reduce(
        (sum, trip) => sum + (trip.collectionStatus === "cash_collected" ? trip.agreedAmount : 0),
        0,
      ),
    [done],
  );
  const debts = useMemo(
    () =>
      done.reduce(
        (sum, trip) => sum + (trip.collectionStatus === "debt" ? trip.agreedAmount : 0),
        0,
      ),
    [done],
  );
  const runAction = async (name: string, data: Record<string, unknown>) => {
    setFeedback("");
    try {
      await action.mutateAsync({ data: { action: name as never, data } });
    } catch {
      setFeedback("تعذر تحديث الرحلة. حدّث القائمة وحاول مجدداً.");
    }
  };
  if (profile?.role !== "transporter")
    return (
      <div role="alert" className="rounded-2xl border border-border bg-card p-5 text-sm font-bold">
        سوق الرحلات متاح لحسابات النقل فقط.
      </div>
    );
  if (isLoading && !state)
    return (
      <div className="space-y-3" aria-label="جارٍ تحميل الرحلات">
        <div className="h-28 animate-pulse rounded-3xl bg-surface" />
        <div className="h-40 animate-pulse rounded-3xl bg-surface" />
      </div>
    );
  if (isError)
    return (
      <div className="rounded-2xl border border-border bg-card p-5 text-center">
        <p role="alert" className="text-sm font-bold">
          تعذر تحميل الرحلات.
        </p>
        <button
          type="button"
          onClick={() => void refetch()}
          className="mt-3 inline-flex items-center gap-2 rounded-xl bg-foreground px-4 py-2 text-xs font-bold text-background"
          data-testid="button-trips-retry"
        >
          <RefreshCw className="size-3.5" />
          إعادة المحاولة
        </button>
      </div>
    );
  const progressAction = (trip: QworxTransportTrip) => {
    if (trip.status === "accepted") return { status: "ready", label: "تأكيد الجاهزية" };
    if (trip.status === "ready") return { status: "pickedUp", label: "تأكيد استلام الحمولة" };
    if (trip.status === "pickedUp") return { status: "delivered", label: "تأكيد التسليم" };
    return null;
  };
  return (
    <div className="space-y-4" data-testid="transporter-trips">
      <section className="relative overflow-hidden rounded-[28px] bg-primary p-5 text-primary-foreground">
        <div className="relative z-[1]">
          <p className="text-[10px] font-bold tracking-wide text-primary-foreground/70">
            عمليات النقل
          </p>
          <h2 className="mt-1 text-2xl font-extrabold">رحلاتك، بوضوح.</h2>
          <p className="mt-1 max-w-sm text-xs leading-5 text-primary-foreground/75">
            تابع الطلبات من القبول حتى التسليم، وسجّل التحصيل بعد كل رحلة.
          </p>
        </div>
        <Truck
          aria-hidden="true"
          className="absolute -bottom-5 end-4 size-28 -rotate-6 text-primary-foreground/10"
        />
        <div className="relative z-[1] mt-5 grid grid-cols-2 gap-2">
          <div className="rounded-2xl bg-primary-foreground/10 p-3">
            <span className="text-[10px] text-primary-foreground/70">رحلات نشطة</span>
            <strong className="mt-1 block text-xl">
              {assigned.filter((t) => !["delivered", "cancelled"].includes(t.status)).length}
            </strong>
          </div>
          <div className="rounded-2xl bg-primary-foreground/10 p-3">
            <span className="text-[10px] text-primary-foreground/70">مكتملة</span>
            <strong className="mt-1 block text-xl">{done.length}</strong>
          </div>
        </div>
      </section>
      <div
        className="grid grid-cols-3 gap-1 rounded-2xl bg-surface p-1"
        role="tablist"
        aria-label="أقسام الرحلات"
      >
        {(
          [
            ["market", "سوق الرحلات"],
            ["assigned", "رحلاتي"],
            ["ledger", "السجل المالي"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            data-testid={`tab-transporter-${key}`}
            className={`min-h-11 rounded-xl px-1 text-[10px] font-extrabold sm:text-xs ${tab === key ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"}`}
          >
            {label}
          </button>
        ))}
      </div>
      {tab === "market" ? (
        <div className="grid grid-cols-2 gap-2">
          <label className="grid gap-1 text-[10px] font-bold">
            نوع الرحلة
            <select
              value={marketType}
              onChange={(event) => setMarketType(event.target.value as typeof marketType)}
              className="h-10 rounded-xl border border-border bg-background px-3 text-xs"
              data-testid="select-market-trip-type"
            >
              <option value="all">كل الرحلات</option>
              <option value="daily">نقل يومي سريع</option>
              <option value="weekly">نقل أسبوعي للصالونات</option>
            </select>
          </label>
          <label className="grid gap-1 text-[10px] font-bold">
            الاتجاه
            <select
              value={marketDirection}
              onChange={(event) => setMarketDirection(event.target.value)}
              className="h-10 rounded-xl border border-border bg-background px-3 text-xs"
              data-testid="select-market-trip-direction"
            >
              <option value="all">كل الاتجاهات</option>
              {TRANSPORT_DIRECTIONS.map((direction) => (
                <option key={direction.value} value={direction.value}>
                  {direction.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      ) : null}
      {feedback ? (
        <p
          role="alert"
          className="rounded-xl bg-destructive/10 p-3 text-xs font-semibold text-destructive"
        >
          {feedback}
        </p>
      ) : null}
      {tab === "ledger" ? (
        <section className="space-y-3" data-testid="section-transporter-ledger">
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl border border-border bg-card p-4">
              <span className="text-[10px] text-muted-foreground">تحصيل نقدي مسجل</span>
              <strong className="mt-1 block text-lg">
                {money(income)} <small className="text-[10px]">دج</small>
              </strong>
            </div>
            <div className="rounded-2xl border border-border bg-card p-4">
              <span className="text-[10px] text-muted-foreground">مبالغ كدين</span>
              <strong className="mt-1 block text-lg">
                {money(debts)} <small className="text-[10px]">دج</small>
              </strong>
            </div>
          </div>
          {done.length ? (
            done.map((trip) => <TripCard key={trip.id} trip={trip} />)
          ) : (
            <EmptyState
              title="لا توجد رحلات مكتملة بعد"
              detail="ستظهر هنا الرحلات المنجزة ونتيجة التحصيل."
            />
          )}
        </section>
      ) : visibleTrips.length ? (
        <section className="space-y-3" aria-live="polite">
          {visibleTrips.map((trip) => {
            const progress = progressAction(trip);
            const requiresOutcome =
              trip.status === "pickedUp" &&
              trip.agreedAmount > 0 &&
              ["flexible", "cashAtDelivery"].includes(trip.collectionMethod);
            return (
              <TripCard key={trip.id} trip={trip}>
                {trip.status === "available" ||
                (trip.status === "requested" && trip.transporterId === profile?.id) ? (
                  <button
                    type="button"
                    disabled={action.isPending}
                    onClick={() => void runAction("acceptTransportTrip", { tripId: trip.id })}
                    data-testid={`button-accept-trip-${trip.id}`}
                    className="min-h-11 w-full rounded-xl bg-primary px-4 text-xs font-extrabold text-primary-foreground disabled:opacity-50"
                  >
                    {trip.status === "available" ? "قبول الرحلة" : "تأكيد قبول الإسناد"}
                  </button>
                ) : null}
                {progress ? (
                  <div className="space-y-2">
                    {requiresOutcome ? (
                      <label className="grid gap-1 text-[10px] font-bold">
                        نتيجة التحصيل
                        <select
                          value={outcomes[trip.id] ?? ""}
                          onChange={(e) =>
                            setOutcomes((previous) => ({ ...previous, [trip.id]: e.target.value }))
                          }
                          className="h-10 rounded-xl border border-border bg-background px-3 text-xs"
                          data-testid={`select-collection-outcome-${trip.id}`}
                        >
                          <option value="">اختر النتيجة</option>
                          <option value="cash_collected">تم التحصيل نقداً</option>
                          <option value="debt">تسجيل المبلغ كدين</option>
                        </select>
                      </label>
                    ) : null}
                    <button
                      type="button"
                      disabled={action.isPending || (requiresOutcome && !outcomes[trip.id])}
                      onClick={() =>
                        void runAction("updateTransportTrip", {
                          tripId: trip.id,
                          status: progress.status,
                          ...(progress.status === "delivered"
                            ? {
                                collectionStatus:
                                  outcomes[trip.id] ??
                                  (trip.collectionMethod === "none" ? "not_applicable" : undefined),
                              }
                            : {}),
                        })
                      }
                      data-testid={`button-progress-trip-${trip.id}`}
                      className="min-h-11 w-full rounded-xl bg-foreground px-4 text-xs font-extrabold text-background disabled:opacity-50"
                    >
                      {progress.label}
                    </button>
                  </div>
                ) : null}
                {trip.requesterPhone && trip.transporterId === profile?.id ? (
                  <a
                    href={`tel:${trip.requesterPhone.replace(/\s/g, "")}`}
                    data-testid={`link-trip-requester-phone-${trip.id}`}
                    className="flex min-h-10 items-center justify-center gap-2 rounded-xl border border-border text-xs font-bold"
                  >
                    <Phone className="size-4" />
                    الاتصال بطالب النقل
                  </a>
                ) : null}
              </TripCard>
            );
          })}
        </section>
      ) : (
        <EmptyState
          title={tab === "market" ? "لا توجد رحلات مفتوحة الآن" : "لا توجد رحلات مسندة إليك"}
          detail={
            tab === "market"
              ? "ستظهر الطلبات الجديدة هنا فور نشرها."
              : "ستظهر رحلاتك المباشرة والمقبولة هنا."
          }
        />
      )}
    </div>
  );
}

function TripCard({ trip, children }: { trip: QworxTransportTrip; children?: ReactNode }) {
  const isWeekly = trip.requestType === "weekly";
  const progress = ["accepted", "ready", "pickedUp", "delivered"].includes(trip.status);
  return (
    <article
      className="space-y-3 rounded-2xl border border-border bg-card p-4"
      data-testid={`card-transport-trip-${trip.id}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <span className="rounded-full bg-surface px-2.5 py-1 text-[9px] font-extrabold">
            {isWeekly ? "أرائك أسبوعية" : "بضائع يومية"}
          </span>
          <h3 className="mt-2 text-sm font-extrabold">{trip.itemDescription}</h3>
          <p className="mt-1 text-[10px] text-muted-foreground">
            {trip.quantity} {trip.quantity === 1 ? "حمولة" : "حمولات"} ·{" "}
            {trip.scheduledDate || trip.scheduledDay}
          </p>
        </div>
        <span className="shrink-0 rounded-full bg-primary/10 px-2.5 py-1 text-[9px] font-bold text-primary">
          {transportStatusLabel(trip.status)}
        </span>
      </div>
      {trip.requester?.name ? (
        <p className="text-[10px] text-muted-foreground">
          طالب النقل: <strong className="text-foreground">{trip.requester.name}</strong>
          {trip.requester.city ? ` · ${trip.requester.city}` : ""}
        </p>
      ) : null}
      <div className="flex items-center gap-2 rounded-xl bg-surface p-3 text-xs font-bold">
        <span className="min-w-0 flex-1 truncate">{trip.originWilaya}</span>
        <ArrowLeftRight className="size-4 shrink-0 text-muted-foreground" />
        <span className="min-w-0 flex-1 truncate">{trip.destinationWilaya}</span>
        <span className="rounded-lg bg-card px-2 py-1 text-[9px]">
          {trip.direction === "east"
            ? "شرق"
            : trip.direction === "west"
              ? "غرب"
              : trip.direction === "north"
                ? "شمال"
                : trip.direction === "south"
                  ? "جنوب"
                  : trip.direction}
        </span>
      </div>
      <div className="flex items-center justify-between text-xs">
        <span className="text-muted-foreground">المبلغ المتفق عليه</span>
        <strong>{money(trip.agreedAmount)} دج</strong>
      </div>
      {trip.agreedAmount > 0 ? (
        <p className="rounded-xl bg-surface px-3 py-2 text-[10px]">
          <span className="text-muted-foreground">التحصيل: </span>
          <strong>
            {trip.collectionMethod === "cash"
              ? "نقداً"
              : trip.collectionMethod === "cashAtDelivery"
                ? "تحصيل نقدي عند التسليم"
                : trip.collectionMethod === "debt"
                  ? "يسجل كدين"
                  : trip.collectionMethod === "none"
                    ? "بدون تحصيل"
                    : "يحدد عند التسليم"}
          </strong>
        </p>
      ) : null}
      {progress ? (
        <div className="flex items-center gap-1" aria-label="تقدم الرحلة">
          {["accepted", "ready", "pickedUp", "delivered"].map((step, index) => (
            <span
              key={step}
              className={`h-1.5 flex-1 rounded-full ${(statusRank[trip.status] ?? -1) >= index ? "bg-primary" : "bg-surface"}`}
            />
          ))}
        </div>
      ) : null}
      {trip.status === "delivered" ? (
        <div className="flex items-center gap-2 rounded-xl bg-surface px-3 py-2 text-[10px]">
          <Banknote className="size-4 text-primary" />
          {trip.collectionStatus === "cash_collected"
            ? "تم التحصيل نقداً"
            : trip.collectionStatus === "debt"
              ? "مسجلة كدين"
              : "لا ينطبق التحصيل"}
        </div>
      ) : null}
      {trip.events?.length ? (
        <ol className="space-y-2 border-s border-border ps-3" aria-label="سجل تقدم الرحلة">
          {trip.events.slice(0, 4).map((event) => (
            <li key={event.id} className="text-[10px] leading-4">
              <strong>{event.actorName}</strong>
              <span className="text-muted-foreground"> · {event.note}</span>
            </li>
          ))}
        </ol>
      ) : null}
      {children}
    </article>
  );
}
function EmptyState({ title, detail }: { title: string; detail: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-border bg-card px-5 py-10 text-center">
      <Truck className="mx-auto size-7 text-muted-foreground" />
      <h3 className="mt-3 text-sm font-extrabold">{title}</h3>
      <p className="mx-auto mt-1 max-w-xs text-xs leading-5 text-muted-foreground">{detail}</p>
    </div>
  );
}
