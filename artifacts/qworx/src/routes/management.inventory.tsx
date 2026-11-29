import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Boxes, Plus, ShoppingCart, TriangleAlert } from "lucide-react";
import { useState, type FormEvent } from "react";

import { WesternNumericInput } from "@/components/WesternNumericInput";
import { useI18n } from "@/lib/i18n";
import { useQworxState } from "@/lib/qworx";

export const Route = createFileRoute("/management/inventory")({ component: InventoryManagement });

const categories = [
  ["fabric", "أقمشة وجلود"],
  ["foam", "إسفنج"],
  ["wood", "خشب وهياكل"],
  ["accessories", "لوازم وإكسسوارات"],
] as const;
const units = [
  ["meter", "متر"],
  ["board", "لوح"],
  ["box", "علبة"],
  ["piece", "قطعة"],
  ["kg", "كغ"],
] as const;

function InventoryManagement() {
  const { dir } = useI18n();
  const { state, action, isLoading } = useQworxState();
  const [name, setName] = useState("");
  const [category, setCategory] = useState<(typeof categories)[number][0]>("fabric");
  const [unit, setUnit] = useState<(typeof units)[number][0]>("meter");
  const [quantity, setQuantity] = useState("0");
  const [minimumQuantity, setMinimumQuantity] = useState("0");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const addItem = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setNotice("");
    if (!name.trim()) {
      setError("أدخل اسم المادة أولاً.");
      return;
    }
    try {
      await action.mutateAsync({ data: { action: "addInventoryItem", data: {
        name: name.trim(), category, unit, quantity: Number(quantity), minimumQuantity: Number(minimumQuantity),
      } } });
      setName("");
      setQuantity("0");
      setMinimumQuantity("0");
      setNotice("تمت إضافة المادة إلى مخزون الورشة.");
    } catch {
      setError("تعذرت إضافة المادة. تحقق من البيانات والاتصال.");
    }
  };

  const adjust = async (itemId: string, kind: "consumption" | "manual") => {
    const amount = window.prompt(kind === "consumption" ? "كمية الصرف؟" : "كمية التزويد اليدوي؟");
    if (!amount || !Number.isFinite(Number(amount)) || Number(amount) <= 0) return;
    const note = window.prompt("ملاحظة قصيرة (اختياري):") ?? "";
    try {
      await action.mutateAsync({ data: { action: "adjustInventory", data: {
        itemId, kind, quantity: Number(amount), note,
      } } });
      setNotice(kind === "consumption" ? "تم تسجيل الصرف." : "تم تسجيل التزويد اليدوي.");
    } catch {
      setError(kind === "consumption" ? "تعذر الصرف؛ تحقق من الرصيد المتاح." : "تعذر تسجيل التزويد.");
    }
  };

  const placeOrder = async (offerId: string, itemId?: string) => {
    const quantity = window.prompt("ما الكمية المطلوبة؟");
    if (!quantity || !Number.isFinite(Number(quantity)) || Number(quantity) <= 0) return;
    try {
      await action.mutateAsync({ data: { action: "createPurchaseOrder", data: {
        offerId, itemId, quantity: Number(quantity),
      } } });
      setNotice("تم إنشاء طلبية الشراء.");
    } catch {
      setError("تعذر إنشاء الطلبية.");
    }
  };

  const updateOrder = async (orderId: string, status: "confirmed" | "received") => {
    try {
      await action.mutateAsync({ data: { action: "updatePurchaseOrderStatus", data: { orderId, status } } });
      setNotice(status === "received" ? "تم تأكيد استلام الطلبية بعد تسجيلها في المخزون عند التسليم." : "تم تأكيد الطلبية.");
    } catch {
      setError("تعذر تحديث حالة الطلبية.");
    }
  };

  const items = state?.inventory ?? [];
  const rawMaterials = items.filter((item) => item.category !== "منتجات جاهزة");
  const finishedProducts = items.filter((item) => item.category === "منتجات جاهزة");
  const offers = state?.supplierOffers ?? [];
  const orders = state?.purchaseOrders ?? [];
  const money = (value: string) => `${new Intl.NumberFormat("fr-DZ").format(Number(value))} دج`;

  return (
    <main dir={dir} className="mx-auto min-h-screen max-w-md bg-background px-5 pb-12 pt-10">
      <Link to="/management" className="inline-flex items-center gap-2 text-sm font-semibold text-muted-foreground">
        <ArrowRight className="size-4 rtl:rotate-180" /> لوحة الإدارة
      </Link>
      <h1 className="mt-6 text-2xl font-extrabold text-foreground">إدارة المخزون والطلب من الموردين</h1>
      <p className="mt-1 text-sm text-muted-foreground">تابع رصيد المواد واطلب احتياج الورشة.</p>

      <form onSubmit={addItem} className="mt-5 space-y-3 rounded-2xl bg-card p-4 shadow-sm">
        <h2 className="font-bold">إضافة مادة للمخزون</h2>
        <input required maxLength={100} value={name} onChange={(e) => setName(e.target.value)} placeholder="اسم المادة" className="h-11 w-full rounded-xl border border-border bg-background px-3 text-sm" />
        <div className="grid grid-cols-2 gap-2">
          <select value={category} onChange={(e) => setCategory(e.target.value as typeof category)} className="h-11 rounded-xl border border-border bg-background px-2 text-xs">
            {categories.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
          <select value={unit} onChange={(e) => setUnit(e.target.value as typeof unit)} className="h-11 rounded-xl border border-border bg-background px-2 text-xs">
            {units.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
          <WesternNumericInput required min="0" step="0.01" value={quantity} onChange={(e) => setQuantity(e.target.value)} placeholder="الكمية الحالية" className="h-11 rounded-xl border border-border bg-background px-3 text-sm" />
          <WesternNumericInput required min="0" step="0.01" value={minimumQuantity} onChange={(e) => setMinimumQuantity(e.target.value)} placeholder="حد التنبيه" className="h-11 rounded-xl border border-border bg-background px-3 text-sm" />
        </div>
        <button type="submit" disabled={action.isPending} aria-busy={action.isPending} data-testid="button-add-inventory-item" className="flex w-full items-center justify-center gap-2 rounded-xl bg-foreground py-3 text-sm font-bold text-background disabled:cursor-wait disabled:opacity-60">
          {action.isPending ? "جارٍ إضافة المادة…" : <><Plus className="size-4" /> إضافة المادة</>}
        </button>
      </form>

      {error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
      {notice && <p role="status" className="mt-3 text-sm text-muted-foreground">{notice}</p>}

      <section className="mt-7 space-y-3">
        <h2 className="flex items-center gap-2 font-bold"><Boxes className="size-4" /> مواد الورشة</h2>
        {isLoading ? <p className="text-sm text-muted-foreground">جارٍ تحميل المخزون…</p> :
          rawMaterials.length ? rawMaterials.map((item) => {
            const low = Number(item.quantity) <= Number(item.minimumQuantity);
            const matchingOffers = offers.filter((offer) =>
              offer.materialName.trim().toLocaleLowerCase() === item.name.trim().toLocaleLowerCase());
            return (
              <article key={item.id} className={`rounded-2xl border p-4 ${low ? "border-orange-300 bg-orange-50/80" : "border-border bg-card"}`}>
                <div className="flex items-start justify-between gap-2">
                  <div><h3 className="font-bold">{item.name}</h3><p className="mt-1 text-xs text-muted-foreground">الحد الأدنى {item.minimumQuantity} {units.find(([v]) => v === item.unit)?.[1] ?? item.unit}</p></div>
                  <div className="text-end"><strong className="text-lg">{item.quantity}</strong><span className="ms-1 text-xs">{units.find(([v]) => v === item.unit)?.[1] ?? item.unit}</span>{low && <span className="mt-1 flex items-center justify-end gap-1 text-[11px] font-bold text-orange-800"><TriangleAlert className="size-3" /> مخزون منخفض</span>}</div>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <button onClick={() => void adjust(item.id, "consumption")} className="rounded-xl border border-border px-2 py-2.5 text-xs font-bold">− صرف</button>
                  <button onClick={() => void adjust(item.id, "manual")} className="rounded-xl border border-border px-2 py-2.5 text-xs font-bold">+ تزويد يدوي</button>
                </div>
                <div className="mt-2 space-y-2">
                  {matchingOffers.map((offer) => <button key={offer.id} onClick={() => void placeOrder(offer.id, item.id)} className="flex w-full items-center justify-between rounded-xl bg-foreground px-3 py-3 text-start text-xs font-bold text-background"><span className="flex items-center gap-2"><ShoppingCart className="size-4" /> اطلب من {offer.supplierName}</span><span>{money(offer.unitPrice)} / {units.find(([v]) => v === offer.unit)?.[1] ?? offer.unit}</span></button>)}
                  {!matchingOffers.length && <p className="rounded-xl bg-background/70 px-3 py-2 text-xs text-muted-foreground">لا توجد عروض لهذه الفئة حالياً.</p>}
                </div>
              </article>
            );
          }) : <p className="rounded-2xl bg-card p-4 text-sm text-muted-foreground">لم تُضف مواد إلى المخزون بعد.</p>}
      </section>

      <section className="mt-7 space-y-3">
        <h2 className="font-bold">المنتجات الجاهزة</h2>
        {finishedProducts.length ? finishedProducts.map((item) => (
          <article key={item.id} className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4">
            <div>
              <strong className="text-sm">{item.name}</strong>
              <p className="mt-1 text-xs text-muted-foreground">منتج مكتمل من طلبيات الورشة</p>
            </div>
            <p className="shrink-0 text-sm font-extrabold">{item.quantity} <span className="text-xs font-normal">{item.unit}</span></p>
          </article>
        )) : <p className="rounded-2xl bg-card p-4 text-sm text-muted-foreground">ستظهر المنتجات الجاهزة عند إتمام طلبيات الإنتاج.</p>}
      </section>

      <section className="mt-7 space-y-3">
        <h2 className="font-bold">سجل حركات المخزون</h2>
        {(state?.inventoryMovements ?? []).length ? state!.inventoryMovements!.map((movement) => (
          <article key={movement.id} className="flex items-center justify-between gap-3 rounded-xl bg-card px-4 py-3 text-xs">
            <div><strong>{items.find((item) => item.id === movement.itemId)?.name ?? "مادة"}</strong>{movement.note && <p className="mt-1 text-muted-foreground">{movement.note}</p>}</div>
            <span className="shrink-0 font-bold">
              {movement.kind === "consumption" || movement.kind === "order_consumption" || movement.kind === "supplier_return" ? "−" : "+"}
              {movement.quantity}
            </span>
          </article>
        )) : <p className="rounded-2xl bg-card p-4 text-sm text-muted-foreground">لا توجد حركات مسجلة بعد.</p>}
      </section>

      <section className="mt-7 space-y-3">
        <h2 className="font-bold">عروض الموردين</h2>
        {offers.length ? offers.map((offer) => <article key={offer.id} className="flex items-center justify-between rounded-2xl bg-card p-4"><div><strong className="text-sm">{offer.materialName}</strong><p className="mt-1 text-xs text-muted-foreground">{offer.supplierName} · {units.find(([v]) => v === offer.unit)?.[1] ?? offer.unit}</p></div><div className="text-end"><strong className="text-sm">{money(offer.unitPrice)}</strong><button onClick={() => void placeOrder(offer.id)} className="mt-2 block rounded-lg bg-surface px-3 py-2 text-xs font-bold">اطلب الآن</button></div></article>) : <p className="rounded-2xl bg-card p-4 text-sm text-muted-foreground">لا توجد عروض موردين منشورة حتى الآن.</p>}
      </section>

      <section className="mt-7 space-y-3">
        <h2 className="font-bold">طلبيات الشراء</h2>
        {orders.length ? orders.map((order) => <article key={order.id} className="rounded-2xl bg-card p-4"><div className="flex justify-between gap-2"><strong className="text-sm">{order.materialName}</strong><span className="text-xs">{order.status === "preparing" || order.status === "pending" ? "قيد التحضير" : order.status === "confirmed" ? "تم التأكيد" : order.status === "delivered" ? "تم التوصيل" : "تم الاستلام"}</span></div><p className="mt-1 text-xs text-muted-foreground">{order.supplierName} · {order.quantity} · {money(order.totalPrice)}</p>{order.status === "delivered" && <button onClick={() => void updateOrder(order.id, "received")} className="mt-3 rounded-lg bg-foreground px-3 py-2 text-xs font-bold text-background">تأكيد الاستلام</button>}</article>) : <p className="rounded-2xl bg-card p-4 text-sm text-muted-foreground">لا توجد طلبيات حالياً.</p>}
      </section>
    </main>
  );
}
