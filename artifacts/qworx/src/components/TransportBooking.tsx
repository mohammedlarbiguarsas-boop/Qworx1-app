import { useState, type FormEvent } from "react";
import { ArrowLeftRight, CalendarDays, Truck } from "lucide-react";

import { WesternNumericInput } from "@/components/WesternNumericInput";
import { useQworxState } from "@/lib/qworx";
import { WorkshopQrScanner } from "@/components/WorkshopQrScanner";
import {
  ALGERIAN_WILAYAS,
  TRANSPORT_DAYS,
  TRANSPORT_DIRECTIONS,
  transportStatusLabel,
} from "@/lib/transport";

export function TransportBooking({
  initialCode = "",
  initialTransporterId = "",
}: {
  initialCode?: string;
  initialTransporterId?: string;
}) {
  const { state, action, isLoading, isError, refetch } = useQworxState();
  const [type, setType] = useState<"daily" | "weekly">("daily");
  const [originWilaya, setOrigin] = useState("");
  const [destinationWilaya, setDestination] = useState("");
  const [direction, setDirection] = useState<string>("east");
  const [scheduledDay, setDay] = useState(TRANSPORT_DAYS[0]);
  const [scheduledDate, setDate] = useState("");
  const [itemDescription, setItem] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [payer, setPayer] = useState("requester");
  const [agreedAmount, setAmount] = useState("");
  const [collectionMethod, setCollection] = useState("flexible");
  const [transporterCode, setCode] = useState(initialCode);
  const [workshopId, setWorkshopId] = useState("");
  const [workshopOrderId, setWorkshopOrderId] = useState("");
  const [feedback, setFeedback] = useState("");
  const [complete, setComplete] = useState(false);
  const requesterAllowed = ["supplier", "workshopOwner", "sewing", "showroom"].includes(
    state?.profile?.role ?? "",
  );
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFeedback("");
    try {
      await action.mutateAsync({
        data: {
          action: "createTransportTrip",
          data: {
            clientRequestId: crypto.randomUUID(),
            requestType: type,
            originWilaya,
            destinationWilaya,
            direction,
            scheduledDay: type === "weekly" ? scheduledDay : "",
            scheduledDate: type === "daily" && scheduledDate ? scheduledDate : null,
            itemDescription: itemDescription.trim(),
            quantity: Number(quantity),
            payer,
            agreedAmount: Number(agreedAmount),
            collectionMethod,
            ...(initialTransporterId
              ? { transporterId: initialTransporterId }
              : transporterCode.trim()
                ? { transporterCode: transporterCode.trim() }
                : {}),
            ...(workshopId.trim() || state?.workshop?.id
              ? { workshopId: workshopId.trim() || state?.workshop?.id }
              : {}),
            ...(workshopOrderId ? { workshopOrderId } : {}),
          },
        },
      });
      setComplete(true);
    } catch {
      setFeedback("تعذر إرسال طلب النقل. تحقق من البيانات وحاول مجدداً.");
    }
  };

  if (isLoading && !state)
    return (
      <div className="space-y-3" aria-label="جارٍ تحميل بيانات الحساب">
        <div className="h-11 animate-pulse rounded-xl bg-surface" />
        <div className="h-32 animate-pulse rounded-2xl bg-surface" />
        <div className="h-40 animate-pulse rounded-2xl bg-surface" />
      </div>
    );
  if (isError && !state)
    return (
      <div className="rounded-2xl border border-border p-5 text-center">
        <p role="alert" className="text-xs font-bold">
          تعذر تحميل بيانات الحساب.
        </p>
        <button
          type="button"
          onClick={() => void refetch()}
          data-testid="button-booking-retry"
          className="mt-3 rounded-xl bg-foreground px-4 py-2 text-xs font-bold text-background"
        >
          إعادة المحاولة
        </button>
      </div>
    );
  if (!requesterAllowed)
    return (
      <div role="alert" className="rounded-2xl border border-border bg-card p-5 text-sm font-bold">
        هذه الصفحة مخصصة للموردين وأصحاب الورش.
      </div>
    );
  if (complete)
    return (
      <section
        className="rounded-3xl border border-border bg-card p-6 text-center"
        data-testid="transport-booking-success"
      >
        <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          <Truck className="size-6" />
        </span>
        <h2 className="mt-3 text-lg font-extrabold">تم إرسال طلب النقل</h2>
        <p className="mt-2 text-sm text-muted-foreground">ستجد تحديثات الطلب في سجل الرحلات.</p>
        <button
          type="button"
          onClick={() => setComplete(false)}
          className="mt-4 rounded-xl bg-foreground px-4 py-2.5 text-xs font-bold text-background"
          data-testid="button-book-another-trip"
        >
          طلب رحلة أخرى
        </button>
        <RequestedTrips />
      </section>
    );

  const selectClass = "h-11 w-full rounded-xl border border-border bg-background px-3 text-sm";
  const fieldClass = "grid gap-1.5 text-xs font-bold";
  return (
    <div className="space-y-5">
      <form onSubmit={submit} className="space-y-4" data-testid="form-transport-booking">
        <div className="grid grid-cols-2 gap-2 rounded-2xl bg-surface p-1">
          {(["daily", "weekly"] as const).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setType(option)}
              aria-pressed={type === option}
              data-testid={`button-booking-type-${option}`}
              className={`min-h-11 rounded-xl text-xs font-extrabold ${type === option ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"}`}
            >
              {option === "daily" ? "بضائع يومية" : "أرائك أسبوعية"}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className={fieldClass}>
            ولاية الانطلاق
            <select
              className={selectClass}
              required
              value={originWilaya}
              onChange={(e) => setOrigin(e.target.value)}
              data-testid="select-trip-origin"
            >
              <option value="">اختر الولاية</option>
              {ALGERIAN_WILAYAS.map((w) => (
                <option key={w}>{w}</option>
              ))}
            </select>
          </label>
          <div className="flex items-end gap-2">
            <label className={`${fieldClass} flex-1`}>
              ولاية الوصول
              <select
                className={selectClass}
                required
                value={destinationWilaya}
                onChange={(e) => setDestination(e.target.value)}
                data-testid="select-trip-destination"
              >
                <option value="">اختر الولاية</option>
                {ALGERIAN_WILAYAS.map((w) => (
                  <option key={w}>{w}</option>
                ))}
              </select>
            </label>
            <span
              aria-hidden="true"
              className="mb-1 flex size-11 shrink-0 items-center justify-center rounded-xl bg-surface"
            >
              <ArrowLeftRight className="size-4" />
            </span>
          </div>
        </div>
        <fieldset className="space-y-2">
          <legend className="mb-2 text-xs font-bold">اتجاه الرحلة</legend>
          <div className="grid grid-cols-4 gap-2">
            {TRANSPORT_DIRECTIONS.map((item) => (
              <button
                key={item.value}
                type="button"
                aria-pressed={direction === item.value}
                onClick={() => setDirection(item.value)}
                data-testid={`button-trip-direction-${item.value}`}
                className={`min-h-10 rounded-xl border text-xs font-bold ${direction === item.value ? "border-primary bg-primary/10 text-primary" : "border-border bg-background"}`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </fieldset>
        <div className="grid grid-cols-2 gap-3">
          {type === "daily" ? (
            <label className={fieldClass}>
              تاريخ الرحلة
              <input
                required
                type="date"
                value={scheduledDate}
                onChange={(e) => setDate(e.target.value)}
                className={selectClass}
                data-testid="input-trip-date"
              />
            </label>
          ) : (
            <label className={fieldClass}>
              يوم التوصيل
              <select
                className={selectClass}
                value={scheduledDay}
                onChange={(e) => setDay(e.target.value)}
                data-testid="select-trip-day"
              >
                {TRANSPORT_DAYS.map((day) => (
                  <option key={day}>{day}</option>
                ))}
              </select>
            </label>
          )}
          <label className={fieldClass}>
            الكمية
            <WesternNumericInput
              className={selectClass}
              type="number"
              min="1"
              max="9999"
              required
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              data-testid="input-trip-quantity"
            />
          </label>
        </div>
        <label className={fieldClass}>
          وصف الحمولة
          <input
            className={selectClass}
            maxLength={180}
            required
            placeholder={type === "weekly" ? "مثال: أريكة ثلاثية" : "مثال: قماش وإسفنج"}
            value={itemDescription}
            onChange={(e) => setItem(e.target.value)}
            data-testid="input-trip-item-description"
          />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className={fieldClass}>
            من يدفع؟
            <select
              value={payer}
              onChange={(e) => setPayer(e.target.value)}
              className={selectClass}
              data-testid="select-trip-payer"
            >
              {state?.profile?.role === "supplier" ? (
                <>
                  <option value="supplier">المورد طالب النقل</option>
                  <option value="workshop">الورشة المستلمة</option>
                </>
              ) : (
                <>
                  <option value="requester">
                    {state?.profile?.role === "showroom" ? "المعرض طالب النقل" : "الورشة"}
                  </option>
                  <option value="receiver">الزبون أو المستلم</option>
                </>
              )}
            </select>
          </label>
          <label className={fieldClass}>
            المبلغ (دج)
            <WesternNumericInput
              type="number"
              min="0"
              step="1"
              required
              value={agreedAmount}
              onChange={(e) => setAmount(e.target.value)}
              className={selectClass}
              data-testid="input-trip-amount"
            />
          </label>
        </div>
        <label className={fieldClass}>
          طريقة التحصيل
          <select
            value={collectionMethod}
            onChange={(e) => setCollection(e.target.value)}
            className={selectClass}
            data-testid="select-trip-collection"
          >
            <option value="flexible">تحدد لاحقاً</option>
            <option value="cash">نقداً مسبقاً</option>
            <option value="cashAtDelivery">نقداً عند التسليم</option>
            <option value="debt">تسجل كدين</option>
            <option value="none">بدون تحصيل</option>
          </select>
        </label>
        <div className="rounded-2xl border border-border bg-surface p-3">
          <p className="text-xs font-extrabold">طريقة إسناد الرحلة</p>
          <p className="mt-1 text-[10px] leading-5 text-muted-foreground">
            {initialTransporterId
              ? "سيُرسل الطلب مباشرة إلى حساب الناقل الذي اخترته."
              : "اترك الكود فارغاً لنشرها في سوق الرحلات، أو أدخل كود ناقل موثوق للإسناد المباشر."}
          </p>
          {!initialTransporterId ? (
            <div className="mt-2 space-y-2">
              <input
                value={transporterCode}
                onChange={(e) => setCode(e.target.value)}
                maxLength={80}
                placeholder="كود الناقل (اختياري)"
                className={selectClass}
                data-testid="input-trip-transporter-code"
              />
              <WorkshopQrScanner
                label="مسح رمز QR للناقل"
                onScan={(value) => setCode(value.trim())}
              />
            </div>
          ) : null}
        </div>
        {state?.workshop?.id ? (
          <p className="rounded-xl bg-primary/5 p-3 text-xs text-secondary-foreground">
            سيتم ربط الرحلة بورشة {state.workshop.name}.
          </p>
        ) : state?.linkedWorkshops?.length ? (
          <label className={fieldClass}>
            ربط بورشة (اختياري)
            <select
              className={selectClass}
              value={workshopId}
              onChange={(e) => setWorkshopId(e.target.value)}
              data-testid="select-trip-workshop"
            >
              <option value="">بدون ربط</option>
              {state.linkedWorkshops.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        {state?.workshopOrders?.length ? (
          <label className={fieldClass}>
            ربط بطلبية صالون (اختياري)
            <select
              className={selectClass}
              value={workshopOrderId}
              onChange={(e) => setWorkshopOrderId(e.target.value)}
              data-testid="select-trip-workshop-order"
            >
              <option value="">بدون ربط بطلبية</option>
              {state.workshopOrders
                .filter((order) => !["ready", "completed", "cancelled"].includes(order.status))
                .map((order) => (
                  <option key={order.id} value={order.id}>
                    {order.title || order.modelName}
                  </option>
                ))}
            </select>
          </label>
        ) : null}
        <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
          <CalendarDays className="size-4" />
          {type === "weekly" ? "رحلة أرائك في موعد أسبوعي" : "نقل بضائع في تاريخ محدد"}
        </div>
        {feedback ? (
          <p role="alert" className="text-xs font-semibold text-destructive">
            {feedback}
          </p>
        ) : null}
        <button
          type="submit"
          disabled={action.isPending}
          data-testid="button-submit-transport-booking"
          className="min-h-12 w-full rounded-2xl bg-primary px-4 text-sm font-extrabold text-primary-foreground disabled:opacity-50"
        >
          {action.isPending ? "جارٍ إرسال الطلب…" : "إرسال طلب النقل"}
        </button>
      </form>
      <RequestedTrips />
    </div>
  );
}

function RequestedTrips() {
  const { state, action } = useQworxState();
  const [error, setError] = useState("");
  const trips = (state?.transportTrips ?? []).filter(
    (trip) => trip.requester?.id === state?.profile?.id,
  );
  if (!trips.length) return null;
  return (
    <section
      className="space-y-3 border-t border-border pt-5"
      data-testid="section-requester-transport-trips"
    >
      <div>
        <h2 className="text-sm font-extrabold">طلبات النقل</h2>
        <p className="mt-1 text-[10px] text-muted-foreground">
          تابع حالة الطلب وألغِه قبل استلام الحمولة.
        </p>
      </div>
      {trips.map((trip) => (
        <article
          key={trip.id}
          className="space-y-2 rounded-2xl border border-border bg-surface p-3"
          data-testid={`card-requester-trip-${trip.id}`}
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-xs font-extrabold">{trip.itemDescription}</h3>
              <p className="mt-1 text-[10px] text-muted-foreground">
                {trip.originWilaya} ← {trip.destinationWilaya} ·{" "}
                {trip.scheduledDate || trip.scheduledDay}
              </p>
            </div>
            <span className="rounded-full bg-card px-2 py-1 text-[9px] font-bold">
              {transportStatusLabel(trip.status)}
            </span>
          </div>
          {trip.status !== "pickedUp" &&
          trip.status !== "delivered" &&
          trip.status !== "cancelled" ? (
            <button
              type="button"
              disabled={action.isPending}
              onClick={() => {
                setError("");
                void action
                  .mutateAsync({
                    data: { action: "cancelTransportTrip", data: { tripId: trip.id } },
                  })
                  .catch(() => setError("تعذر إلغاء الطلب. حاول مجدداً."));
              }}
              data-testid={`button-cancel-requested-trip-${trip.id}`}
              className="min-h-9 rounded-lg border border-destructive/30 px-3 text-[10px] font-bold text-destructive disabled:opacity-50"
            >
              إلغاء الطلب
            </button>
          ) : null}
        </article>
      ))}
      {error ? (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      ) : null}
    </section>
  );
}
