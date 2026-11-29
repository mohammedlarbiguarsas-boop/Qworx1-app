import { useMemo, useState, type ReactNode } from "react";
import { ArrowLeftRight, Banknote, Phone, RefreshCw, Truck } from "lucide-react";

import { useQworxState, type QworxTransportTrip } from "@/lib/qworx";
import { TRANSPORT_DIRECTIONS, transportStatusLabel } from "@/lib/transport";

const money = (value: number) => new Intl.NumberFormat("ar-DZ-u-nu-latn").format(value);
const statusRank: Record<string, number> = { accepted: 0, ready: 1, pickedUp: 2, delivered: 3 };

export function TransportTrips({ initialTab }: { initialTab?: "ledger" }) {
  const { state, action, isLoading, isError, refetch } = useQworxState();
  const [outcomes, setOutcomes] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState("");
  const profile = state?.profile;
  const details = profile?.profileDetails ?? {};
  const trips = state?.transportTrips ?? [];
  const assigned = trips.filter((t) => t.transporterId === profile?.id && t.status !== "cancelled");
  const activeTrips = assigned.filter((trip) => trip.status !== "delivered");
  const dailyTrips = trips.filter(
    (trip) => trip.status === "available" && !trip.transporterId && trip.requestType === "daily",
  );
  const weeklyTrips = trips.filter(
    (trip) => trip.status === "available" && !trip.transporterId && trip.requestType === "weekly",
  );
  const done = assigned.filter((t) => t.status === "delivered");
  const isLedger = initialTab === "ledger";
  const isAvailable = details.availability === "available";
  const directionLabels = (details.transportDirections ?? []).map((direction) =>
    direction === "east"
      ? "شرق"
      : direction === "west"
        ? "غرب"
        : direction === "north"
          ? "شمال"
          : "جنوب",
  );
  const coveredWilayas = details.coverageWilayas ?? [];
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
  const toggleAvailability = async () => {
    setFeedback("");
    try {
      await action.mutateAsync({
        data: {
          action: "editProfile",
          data: {
            name: profile?.name ?? "",
            bio: profile?.bio ?? "",
            city: profile?.city ?? "",
            phone: profile?.phone ?? "",
            avatarUrl: profile?.avatarUrl ?? "",
            coverUrl: profile?.coverUrl ?? "",
            specialties: profile?.specialties ?? [],
            socialLinks: profile?.socialLinks ?? {},
            profileDetails: { ...details, availability: isAvailable ? "busy" : "available" },
          },
        },
      });
    } catch {
      setFeedback("تعذر تحديث حالة التوفر. حاول مجدداً.");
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
    if (trip.status === "accepted") return { status: "ready", label: "تأكيد جاهزية التحميل" };
    if (trip.status === "ready") return { status: "pickedUp", label: "تأكيد تحميل الحمولة" };
    if (trip.status === "pickedUp") return { status: "delivered", label: "تم التسليم" };
    return null;
  };
  const renderTrip = (trip: QworxTransportTrip) => {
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
                  onChange={(event) =>
                    setOutcomes((previous) => ({ ...previous, [trip.id]: event.target.value }))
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
  };
  return (
    <div className="space-y-4" data-testid="transporter-trips">
      {isLedger ? (
        <header>
          <h2 className="text-xl font-extrabold">دفتر الرحلات</h2>
          <p className="mt-1 text-xs text-muted-foreground">ملخص الرحلات المكتملة والتحصيل.</p>
        </header>
      ) : (
        <>
          <section
            className="flex items-center justify-between gap-3 rounded-3xl border border-border bg-card p-4"
            data-testid="section-transporter-availability"
          >
            <div className="min-w-0">
              <p className="text-[10px] font-bold text-primary">حالة النقل</p>
              <h2 className="mt-1 text-sm font-extrabold">
                {isAvailable ? "متاح للرحلات الآن" : "في رحلة حالياً"}
              </h2>
              <p className="mt-1 truncate text-[10px] text-muted-foreground">
                {details.vehicleType || "نوع الشاحنة غير محدد"}
                {coveredWilayas.length
                  ? ` · ${coveredWilayas.slice(0, 2).join("، ")}${coveredWilayas.length > 2 ? ` +${coveredWilayas.length - 2}` : ""}`
                  : " · نطاق العمل غير محدد"}
                {directionLabels.length ? ` · ${directionLabels.join("، ")}` : ""}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={isAvailable}
              aria-label="تغيير حالة التوفر للرحلات"
              onClick={() => void toggleAvailability()}
              disabled={action.isPending}
              data-testid="switch-transporter-market-availability"
              className={`relative h-8 w-14 shrink-0 rounded-full transition-colors disabled:opacity-50 ${isAvailable ? "bg-primary" : "bg-muted"}`}
            >
              <span
                className={`absolute top-1 size-6 rounded-full bg-background transition-transform ${isAvailable ? "start-1" : "start-1 translate-x-6 rtl:-translate-x-6"}`}
              />
            </button>
          </section>
          <header>
            <p className="text-[10px] font-extrabold uppercase tracking-[.14em] text-primary">
              Qworx / النقل
            </p>
            <h2 className="mt-1 text-2xl font-extrabold">سوق الرحلات</h2>
          </header>
        </>
      )}
      {feedback ? (
        <p
          role="alert"
          className="rounded-xl bg-destructive/10 p-3 text-xs font-semibold text-destructive"
        >
          {feedback}
        </p>
      ) : null}
      {isLedger ? (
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
      ) : (
        <>
          <section className="space-y-3" data-testid="section-transporter-active-trips">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-base font-extrabold">رحلاتي النشطة</h3>
              <span className="text-[10px] text-muted-foreground">{activeTrips.length} رحلة</span>
            </div>
            {activeTrips.length ? (
              activeTrips.map(renderTrip)
            ) : (
              <EmptyState
                title="لا توجد رحلات نشطة"
                detail="اقبل رحلة من السوق لتظهر هنا وتتابع تحميلها وتسليمها."
              />
            )}
          </section>
          <MarketSection
            title="رحلات يومية سريعة"
            description="نقل القماش والسلع بين المورّدين والورشات."
            trips={dailyTrips}
            emptyDetail="ستظهر هنا طلبات نقل البضائع اليومية."
            renderTrip={renderTrip}
            testId="section-transporter-daily-market"
          />
          <MarketSection
            title="رحلات أسبوعية للصالونات"
            description="حسب الولايات والاتجاهات وأيام النقل المحددة."
            trips={weeklyTrips}
            emptyDetail="ستظهر هنا طلبات نقل الصالونات بين الولايات."
            renderTrip={renderTrip}
            testId="section-transporter-weekly-market"
          />
        </>
      )}
    </div>
  );
}

function MarketSection({
  title,
  description,
  trips,
  emptyDetail,
  renderTrip,
  testId,
}: {
  title: string;
  description: string;
  trips: QworxTransportTrip[];
  emptyDetail: string;
  renderTrip: (trip: QworxTransportTrip) => ReactNode;
  testId: string;
}) {
  return (
    <section className="space-y-3" data-testid={testId}>
      <div>
        <h3 className="text-base font-extrabold">{title}</h3>
        <p className="mt-1 text-[10px] text-muted-foreground">{description}</p>
      </div>
      {trips.length ? (
        trips.map(renderTrip)
      ) : (
        <EmptyState title="لا توجد رحلات متاحة الآن" detail={emptyDetail} />
      )}
    </section>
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
