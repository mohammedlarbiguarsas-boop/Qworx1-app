import { createFileRoute } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  ClipboardList,
  Package,
  Plus,
  Save,
  Wallet,
} from "lucide-react";
import { useRequestUploadUrl } from "@workspace/api-client-react";

import { QworxBottomNav } from "@/components/QworxBottomNav";
import { WesternNumericInput } from "@/components/WesternNumericInput";
import { profileImageUrl } from "@/components/ProfileEditor";
import { useQworxState, type QworxShowroomInventoryItem } from "@/lib/qworx";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/showroom/orders")({
  head: () => ({
    meta: [
      { title: "طلباتي ومخزون المعرض — Qworx" },
      { name: "description", content: "إدارة طلبيات المعرض ومخزونه ودفتر حساباته." },
    ],
  }),
  component: ShowroomOrdersPage,
});

type TabKey = "orders" | "inventory" | "finance";
type OrderType = "purchase" | "sale";

const fieldClass =
  "h-11 w-full rounded-xl border border-border bg-background px-3 text-sm text-foreground";
const money = (value: string | number) =>
  new Intl.NumberFormat("ar-DZ-u-nu-latn", { maximumFractionDigits: 2 }).format(Number(value) || 0);
const purchaseStatuses: Record<string, string> = {
  preparing: "قيد التحضير",
  inTransit: "قيد النقل",
  received: "تم الاستلام",
  completed: "مكتملة",
};

function ShowroomOrdersPage() {
  const { dir } = useI18n();
  const { state, action, isLoading, isError, refetch } = useQworxState();
  const upload = useRequestUploadUrl();
  const [tab, setTab] = useState<TabKey>("orders");
  const [showOrderForm, setShowOrderForm] = useState(false);
  const [showItemForm, setShowItemForm] = useState(false);
  const [editingItem, setEditingItem] = useState<QworxShowroomInventoryItem | null>(null);
  const [orderType, setOrderType] = useState<OrderType>("purchase");
  const [inventoryItemId, setInventoryItemId] = useState("");
  const [counterpartyId, setCounterpartyId] = useState("");
  const [counterpartyName, setCounterpartyName] = useState("");
  const [orderTitle, setOrderTitle] = useState("");
  const [orderQuantity, setOrderQuantity] = useState("1");
  const [totalAmount, setTotalAmount] = useState("");
  const [paidAmount, setPaidAmount] = useState("0");
  const [orderNote, setOrderNote] = useState("");
  const [itemName, setItemName] = useState("");
  const [itemModel, setItemModel] = useState("");
  const [itemQuantity, setItemQuantity] = useState("0");
  const [itemUnit, setItemUnit] = useState("قطعة");
  const [itemCost, setItemCost] = useState("0");
  const [itemSalePrice, setItemSalePrice] = useState("0");
  const [itemFabric, setItemFabric] = useState("");
  const [itemColors, setItemColors] = useState("");
  const [itemImage, setItemImage] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [debtPayment, setDebtPayment] = useState<Record<string, string>>({});

  const profile = state?.profile;
  const items = state?.showroomInventory ?? [];
  const orders = state?.showroomOrders ?? [];
  const debts = state?.showroomDebts ?? [];
  const movements = state?.showroomMoneyMovements ?? [];
  const counterparties = (state?.profileDirectory ?? []).filter((entry) =>
    ["workshopOwner", "sewing", "showroom", "supplier", "customer"].includes(entry.role),
  );
  const selectedProduct = items.find((item) => item.id === inventoryItemId);
  const purchaseOrders = orders.filter((order) => order.type === "purchase");
  const salesOrders = orders.filter((order) => order.type === "sale");
  const totalIncome = movements
    .filter((movement) => movement.kind === "income")
    .reduce((sum, movement) => sum + Number(movement.amount), 0);
  const totalExpense = movements
    .filter((movement) => movement.kind === "expense")
    .reduce((sum, movement) => sum + Number(movement.amount), 0);
  const openReceivable = debts.reduce(
    (sum, debt) =>
      sum + (debt.direction === "receivable" ? Number(debt.amount) - Number(debt.paidAmount) : 0),
    0,
  );
  const openPayable = debts.reduce(
    (sum, debt) =>
      sum + (debt.direction === "payable" ? Number(debt.amount) - Number(debt.paidAmount) : 0),
    0,
  );
  const tabs: Array<{ key: TabKey; label: string; icon: typeof Package }> = [
    { key: "orders", label: "الطلبيات", icon: ClipboardList },
    { key: "inventory", label: "المخزون", icon: Package },
    { key: "finance", label: "الحسابات", icon: Wallet },
  ];

  const clearMessage = () => {
    setNotice("");
    setError("");
  };

  const resetItemForm = () => {
    setEditingItem(null);
    setItemName("");
    setItemModel("");
    setItemQuantity("0");
    setItemUnit("قطعة");
    setItemCost("0");
    setItemSalePrice("0");
    setItemFabric("");
    setItemColors("");
    setItemImage(null);
  };

  const editItem = (item: QworxShowroomInventoryItem) => {
    setEditingItem(item);
    setItemName(item.name);
    setItemModel(item.model);
    setItemQuantity(item.quantity);
    setItemUnit(item.unit);
    setItemCost(item.costPrice);
    setItemSalePrice(item.salePrice);
    setItemFabric(item.suitableFabric);
    setItemColors(item.availableColors.join("، "));
    setItemImage(null);
    setShowItemForm(true);
  };

  const saveItem = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    clearMessage();
    setSaving(true);
    try {
      let mediaUrl = editingItem?.mediaUrl ?? null;
      if (itemImage) {
        const { uploadURL, objectPath } = await upload.mutateAsync({
          data: { name: itemImage.name, size: itemImage.size, contentType: itemImage.type },
        });
        const response = await fetch(uploadURL, {
          method: "PUT",
          headers: { "Content-Type": itemImage.type },
          body: itemImage,
        });
        if (!response.ok) throw new Error("تعذر رفع صورة المنتج.");
        mediaUrl = objectPath;
      }
      await action.mutateAsync({
        data: {
          action: "saveShowroomInventoryItem",
          data: {
            ...(editingItem ? { itemId: editingItem.id } : {}),
            name: itemName.trim(),
            model: itemModel.trim(),
            quantity: Number(itemQuantity),
            unit: itemUnit.trim() || "قطعة",
            costPrice: Number(itemCost || 0),
            salePrice: Number(itemSalePrice || 0),
            suitableFabric: itemFabric.trim(),
            availableColors: itemColors
              .split(/[،,]/)
              .map((value) => value.trim())
              .filter(Boolean),
            mediaUrl,
          },
        },
      });
      setNotice(editingItem ? "تم تحديث بيانات المنتج ورصيده." : "تمت إضافة المنتج إلى المخزون.");
      setShowItemForm(false);
      resetItemForm();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "تعذر حفظ المنتج.");
    } finally {
      setSaving(false);
    }
  };

  const saveOrder = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    clearMessage();
    if (Number(paidAmount || 0) > Number(totalAmount || 0)) {
      setError("المبلغ المدفوع لا يمكن أن يتجاوز إجمالي الطلبية.");
      return;
    }
    if (orderType === "sale" && selectedProduct && Number(selectedProduct.quantity) < Number(orderQuantity)) {
      setError("الكمية المطلوبة أكبر من الرصيد المتوفر.");
      return;
    }
    setSaving(true);
    try {
      const selectedCounterparty = counterparties.find((entry) => entry.id === counterpartyId);
      await action.mutateAsync({
        data: {
          action: "createShowroomOrder",
          data: {
            type: orderType,
            inventoryItemId: orderType === "sale" ? inventoryItemId : inventoryItemId || null,
            counterpartyId: counterpartyId || null,
            counterpartyName: selectedCounterparty?.name || counterpartyName.trim(),
            title: orderTitle.trim() || selectedProduct?.name || "طلبية معرض",
            quantity: Number(orderQuantity),
            totalAmount: Number(totalAmount || 0),
            paidAmount: Number(paidAmount || 0),
            note: orderNote.trim(),
          },
        },
      });
      setNotice(
        orderType === "sale"
          ? "سُجل البيع وخُصم المخزون وأضيفت حركة الحساب."
          : "سُجل طلب الشراء. يضاف المخزون عند تأكيد الاستلام.",
      );
      setShowOrderForm(false);
      setOrderTitle("");
      setOrderQuantity("1");
      setTotalAmount("");
      setPaidAmount("0");
      setOrderNote("");
      setCounterpartyId("");
      setCounterpartyName("");
      setInventoryItemId("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "تعذر تسجيل الطلبية.");
    } finally {
      setSaving(false);
    }
  };

  const updatePurchase = async (orderId: string, status: "inTransit" | "received") => {
    clearMessage();
    try {
      await action.mutateAsync({
        data: { action: "receiveShowroomOrder", data: { orderId, status } },
      });
      setNotice(status === "received" ? "تم تأكيد الاستلام وتحديث المخزون." : "تم تحديث الحالة إلى قيد النقل.");
    } catch {
      setError("تعذر تحديث الطلبية. حدّث الصفحة وحاول مجدداً.");
    }
  };

  const payDebt = async (debtId: string) => {
    clearMessage();
    const amount = Number(debtPayment[debtId] ?? 0);
    try {
      await action.mutateAsync({
        data: { action: "settleShowroomDebt", data: { debtId, amount } },
      });
      setDebtPayment((current) => ({ ...current, [debtId]: "" }));
      setNotice("تم تسجيل التحصيل أو التسديد في الدفتر.");
    } catch {
      setError("تعذر تسجيل المبلغ. تحقق من الرصيد المتبقي.");
    }
  };

  if (isLoading && !state) {
    return (
      <main dir={dir} className="mx-auto min-h-[70dvh] max-w-2xl space-y-3 p-5">
        <div className="h-28 animate-pulse rounded-3xl bg-surface" />
        <div className="h-48 animate-pulse rounded-3xl bg-surface" />
      </main>
    );
  }

  if (isError || profile?.role !== "showroom") {
    return (
      <main
        dir={dir}
        className="mx-auto flex min-h-[70dvh] max-w-md flex-col items-center justify-center p-6 text-center"
      >
        <p className="text-sm font-bold">
          {isError ? "تعذر تحميل بيانات المعرض." : "هذه الأدوات متاحة لصاحب حساب المعرض فقط."}
        </p>
        {isError ? (
          <button
            type="button"
            onClick={() => void refetch()}
            className="mt-4 rounded-xl bg-foreground px-4 py-3 text-xs font-bold text-background"
          >
            إعادة المحاولة
          </button>
        ) : null}
      </main>
    );
  }

  return (
    <div dir={dir} className="min-h-[100dvh] bg-background pb-24">
      <main className="mx-auto max-w-2xl space-y-4 px-4 pb-8 pt-5 sm:px-6">
        <header className="rounded-3xl bg-primary p-5 text-primary-foreground">
          <p className="text-xs font-semibold text-primary-foreground/75">إدارة المعرض</p>
          <h1 className="mt-1 text-2xl font-extrabold">طلباتي ومخزوني</h1>
          <p className="mt-2 text-xs leading-5 text-primary-foreground/80">
            تابع الشراء والبيع، رصيد المعروض، والتحصيل النقدي والديون.
          </p>
          <div className="mt-4 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-background/10 p-2">
              <strong className="block text-lg">{orders.filter((order) => order.status !== "received" && order.status !== "completed").length}</strong>
              <span className="text-[10px]">طلبات مفتوحة</span>
            </div>
            <div className="rounded-xl bg-background/10 p-2">
              <strong className="block text-lg">{items.length}</strong>
              <span className="text-[10px]">أصناف المعروض</span>
            </div>
            <div className="rounded-xl bg-background/10 p-2">
              <strong className="block text-lg">{money(totalIncome - totalExpense)}</strong>
              <span className="text-[10px]">الرصيد · دج</span>
            </div>
          </div>
        </header>

        <div className="flex rounded-2xl bg-surface p-1" role="tablist" aria-label="أقسام إدارة المعرض">
          {tabs.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              onClick={() => setTab(key)}
              className={`flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl px-2 text-xs font-bold ${
                tab === key ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"
              }`}
            >
              <Icon className="size-4" />
              {label}
            </button>
          ))}
        </div>

        {notice ? (
          <p role="status" className="rounded-xl bg-emerald-50 px-3 py-2.5 text-xs font-semibold text-emerald-900">
            {notice}
          </p>
        ) : null}
        {error ? (
          <p role="alert" className="rounded-xl bg-destructive/10 px-3 py-2.5 text-xs font-semibold text-destructive">
            {error}
          </p>
        ) : null}

        {tab === "orders" ? (
          <section className="space-y-4" data-testid="section-showroom-orders">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-extrabold">مشتريات ومبيعات المعرض</h2>
                <p className="mt-1 text-[10px] text-muted-foreground">
                  يُضاف شراء الجملة للمخزون عند تأكيد الاستلام، ويُخصم البيع فور تسجيله.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowOrderForm((open) => !open);
                  clearMessage();
                }}
                className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl bg-primary px-3 text-xs font-bold text-primary-foreground"
                data-testid="button-showroom-add-order"
              >
                <Plus className="size-4" /> تسجيل طلبية
              </button>
            </div>
            {showOrderForm ? (
              <form onSubmit={(event) => void saveOrder(event)} className="space-y-3 rounded-2xl border border-border bg-card p-4">
                <div className="grid grid-cols-2 gap-2">
                  <button type="button" onClick={() => setOrderType("purchase")} aria-pressed={orderType === "purchase"} className={`min-h-10 rounded-xl text-xs font-bold ${orderType === "purchase" ? "bg-primary text-primary-foreground" : "bg-surface"}`}>شراء بالجملة</button>
                  <button type="button" onClick={() => setOrderType("sale")} aria-pressed={orderType === "sale"} className={`min-h-10 rounded-xl text-xs font-bold ${orderType === "sale" ? "bg-primary text-primary-foreground" : "bg-surface"}`}>بيع للزبون</button>
                </div>
                {orderType === "sale" ? (
                  <label className="block text-xs font-bold">الصنف من المخزون
                    <select required value={inventoryItemId} onChange={(event) => { setInventoryItemId(event.target.value); const item = items.find((entry) => entry.id === event.target.value); if (item) setOrderTitle(item.name); }} className={`${fieldClass} mt-1`}>
                      <option value="">اختر الصنف</option>
                      {items.map((item) => <option key={item.id} value={item.id}>{item.name} · متوفر {item.quantity}</option>)}
                    </select>
                  </label>
                ) : (
                  <label className="block text-xs font-bold">إضافة الكمية إلى صنف موجود (اختياري)
                    <select value={inventoryItemId} onChange={(event) => setInventoryItemId(event.target.value)} className={`${fieldClass} mt-1`}>
                      <option value="">إنشاء صنف عند الاستلام</option>
                      {items.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                    </select>
                  </label>
                )}
                <label className="block text-xs font-bold">الموديل أو وصف الطلبية
                  <input required value={orderTitle} onChange={(event) => setOrderTitle(event.target.value)} placeholder="مثال: صالون موديل 7 مقاعد" className={`${fieldClass} mt-1`} />
                </label>
                <label className="block text-xs font-bold">الجهة المقابلة
                  <select value={counterpartyId} onChange={(event) => { setCounterpartyId(event.target.value); const selected = counterparties.find((entry) => entry.id === event.target.value); if (selected) setCounterpartyName(selected.name); }} className={`${fieldClass} mt-1`}>
                    <option value="">جهة غير مسجلة / زبون نقدي</option>
                    {counterparties.map((entry) => <option key={entry.id} value={entry.id}>{entry.name} · {entry.role === "showroom" ? "معرض" : entry.role === "supplier" ? "مورد" : entry.role === "customer" ? "زبون" : "ورشة"}</option>)}
                  </select>
                  {!counterpartyId ? <input value={counterpartyName} onChange={(event) => setCounterpartyName(event.target.value)} placeholder="اسم الزبون أو الجهة" required className={`${fieldClass} mt-2`} /> : null}
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <label className="text-xs font-bold">الكمية
                    <WesternNumericInput required min="0.01" step="0.01" value={orderQuantity} onChange={(event) => setOrderQuantity(event.target.value)} className={`${fieldClass} mt-1`} />
                  </label>
                  <label className="text-xs font-bold">الإجمالي · دج
                    <WesternNumericInput required min="0" step="0.01" value={totalAmount} onChange={(event) => setTotalAmount(event.target.value)} className={`${fieldClass} mt-1`} />
                  </label>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <label className="text-xs font-bold">المدفوع نقداً · دج
                    <WesternNumericInput min="0" step="0.01" value={paidAmount} onChange={(event) => setPaidAmount(event.target.value)} className={`${fieldClass} mt-1`} />
                  </label>
                  <div className="flex flex-col justify-end rounded-xl bg-surface p-3 text-xs">
                    <span className="text-muted-foreground">المتبقي</span>
                    <strong className="mt-1">{money(Math.max(0, Number(totalAmount || 0) - Number(paidAmount || 0)))} دج</strong>
                  </div>
                </div>
                <textarea value={orderNote} onChange={(event) => setOrderNote(event.target.value)} placeholder="ملاحظات اختيارية" className="min-h-20 w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm" />
                <button disabled={saving || action.isPending} className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-foreground text-xs font-bold text-background disabled:opacity-50">
                  <Save className="size-4" /> {saving ? "جارٍ الحفظ…" : "حفظ الطلبية"}
                </button>
              </form>
            ) : null}
            <OrderGroup title="طلبات الشراء بالجملة" orders={purchaseOrders} onUpdate={updatePurchase} />
            <OrderGroup title="طلبات البيع للزبائن" orders={salesOrders} />
          </section>
        ) : null}

        {tab === "inventory" ? (
          <section className="space-y-4" data-testid="section-showroom-inventory">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-extrabold">المعروض والقطع الجاهزة</h2>
                <p className="mt-1 text-[10px] text-muted-foreground">تظهر بيانات الكتالوج المختارة في ملفك العام.</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (showItemForm) {
                    setShowItemForm(false);
                    resetItemForm();
                  } else {
                    setShowItemForm(true);
                  }
                  clearMessage();
                }}
                className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl bg-primary px-3 text-xs font-bold text-primary-foreground"
                data-testid="button-showroom-add-inventory"
              >
                <Plus className="size-4" /> صنف جديد
              </button>
            </div>
            {showItemForm ? (
              <form onSubmit={(event) => void saveItem(event)} className="space-y-3 rounded-2xl border border-border bg-card p-4">
                <h3 className="text-xs font-extrabold">{editingItem ? "تعديل الصنف" : "إضافة صنف للمعروض"}</h3>
                <div className="grid grid-cols-2 gap-2">
                  <label className="text-xs font-bold">اسم الصنف<input required value={itemName} onChange={(event) => setItemName(event.target.value)} className={`${fieldClass} mt-1`} /></label>
                  <label className="text-xs font-bold">الموديل<input value={itemModel} onChange={(event) => setItemModel(event.target.value)} className={`${fieldClass} mt-1`} /></label>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <label className="text-xs font-bold">الكمية<WesternNumericInput required min="0" step="0.01" value={itemQuantity} onChange={(event) => setItemQuantity(event.target.value)} className={`${fieldClass} mt-1`} /></label>
                  <label className="text-xs font-bold">الوحدة<input value={itemUnit} onChange={(event) => setItemUnit(event.target.value)} className={`${fieldClass} mt-1`} /></label>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <label className="text-xs font-bold">سعر الشراء المرجعي<WesternNumericInput min="0" step="0.01" value={itemCost} onChange={(event) => setItemCost(event.target.value)} className={`${fieldClass} mt-1`} /></label>
                  <label className="text-xs font-bold">سعر البيع<WesternNumericInput min="0" step="0.01" value={itemSalePrice} onChange={(event) => setItemSalePrice(event.target.value)} className={`${fieldClass} mt-1`} /></label>
                </div>
                <label className="block text-xs font-bold">القماش المناسب
                  <input value={itemFabric} onChange={(event) => setItemFabric(event.target.value)} className={`${fieldClass} mt-1`} />
                </label>
                <label className="block text-xs font-bold">الألوان المتوفرة
                  <input value={itemColors} onChange={(event) => setItemColors(event.target.value)} placeholder="بيج، رمادي، أزرق" className={`${fieldClass} mt-1`} />
                </label>
                <label className="flex min-h-11 cursor-pointer items-center rounded-xl border border-dashed border-border px-3 text-xs text-muted-foreground">
                  {itemImage?.name ?? (editingItem?.mediaUrl ? "اختيار صورة جديدة" : "إضافة صورة للكتالوج")}
                  <input type="file" accept="image/*" className="sr-only" onChange={(event) => setItemImage(event.currentTarget.files?.[0] ?? null)} />
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button type="button" onClick={() => { setShowItemForm(false); resetItemForm(); }} className="min-h-11 rounded-xl border border-border text-xs font-bold">إلغاء</button>
                  <button disabled={saving || upload.isPending || action.isPending} className="min-h-11 rounded-xl bg-foreground text-xs font-bold text-background disabled:opacity-50">
                    {saving ? "جارٍ الحفظ…" : "حفظ الصنف"}
                  </button>
                </div>
              </form>
            ) : null}
            {items.length ? (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {items.map((item) => (
                  <article key={item.id} className="overflow-hidden rounded-2xl border border-border bg-card" data-testid={`card-showroom-inventory-${item.id}`}>
                    {item.mediaUrl ? <img src={profileImageUrl(item.mediaUrl)} alt={item.name} className="aspect-square w-full object-cover" /> : <div className="flex aspect-square items-center justify-center bg-surface"><Package className="size-8 text-primary/70" /></div>}
                    <div className="space-y-2 p-3">
                      <h3 className="truncate text-xs font-extrabold">{item.name}</h3>
                      <p className="truncate text-[10px] text-muted-foreground">{item.model || "موديل غير محدد"}</p>
                      <p className="text-xs font-bold">{money(item.quantity)} {item.unit}</p>
                      <p className="text-[10px] text-muted-foreground">سعر البيع: {money(item.salePrice)} دج</p>
                      <button type="button" onClick={() => editItem(item)} className="min-h-9 w-full rounded-lg border border-border text-[10px] font-bold">تعديل الصنف والرصيد</button>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <EmptyState icon={Package} title="المخزون فارغ" detail="أضف أصنافك أو أكد استلام أول طلب شراء." />
            )}
            {state?.showroomInventoryMovements?.length ? (
              <section className="rounded-2xl border border-border bg-card p-4">
                <h3 className="text-xs font-extrabold">آخر حركات المخزون</h3>
                <div className="mt-3 space-y-2">
                  {state.showroomInventoryMovements.slice(0, 8).map((movement) => (
                    <div key={movement.id} className="flex items-center justify-between gap-2 border-b border-border pb-2 text-[10px] last:border-0">
                      <span>{movement.note}</span>
                      <strong>{["sale", "manual_decrease"].includes(movement.kind) ? "−" : "+"}{money(movement.quantity)}</strong>
                    </div>
                  ))}
                </div>
              </section>
            ) : null}
          </section>
        ) : null}

        {tab === "finance" ? (
          <section className="space-y-4" data-testid="section-showroom-finance">
            <div className="grid grid-cols-2 gap-2">
              <SummaryCard label="المداخيل النقدية" value={totalIncome} positive />
              <SummaryCard label="المصاريف النقدية" value={totalExpense} />
              <SummaryCard label="مستحقات لك" value={openReceivable} positive />
              <SummaryCard label="مبالغ عليك" value={openPayable} />
            </div>
            <section className="rounded-2xl border border-border bg-card p-4">
              <h2 className="text-sm font-extrabold">دفتر الديون</h2>
              {debts.length ? (
                <div className="mt-3 space-y-3">
                  {debts.map((debt) => {
                    const remaining = Math.max(0, Number(debt.amount) - Number(debt.paidAmount));
                    return (
                      <article key={debt.id} className="rounded-xl bg-surface p-3" data-testid={`card-showroom-debt-${debt.id}`}>
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <h3 className="text-xs font-bold">{debt.counterpartyName}</h3>
                            <p className="mt-1 text-[10px] text-muted-foreground">{debt.direction === "receivable" ? "مستحق للمعرض" : "مستحق على المعرض"} · الإجمالي {money(debt.amount)} دج</p>
                          </div>
                          <strong className="text-xs">{money(remaining)} دج</strong>
                        </div>
                        {remaining > 0 ? (
                          <div className="mt-3 flex gap-2">
                            <WesternNumericInput aria-label="المبلغ المحصل أو المسدد" min="0.01" max={remaining} step="0.01" value={debtPayment[debt.id] ?? ""} onChange={(event) => setDebtPayment((current) => ({ ...current, [debt.id]: event.target.value }))} placeholder="المبلغ بالدينار" className="h-9 min-w-0 flex-1 rounded-lg border border-border bg-background px-2 text-xs" />
                            <button type="button" onClick={() => void payDebt(debt.id)} disabled={action.isPending} className="inline-flex min-h-9 items-center gap-1 rounded-lg bg-foreground px-3 text-[10px] font-bold text-background disabled:opacity-50"><Check className="size-3.5" /> تسجيل</button>
                          </div>
                        ) : <p className="mt-2 text-[10px] font-semibold text-emerald-800">تمت التسوية</p>}
                      </article>
                    );
                  })}
                </div>
              ) : <p className="mt-3 text-xs text-muted-foreground">لا توجد ديون مسجلة.</p>}
            </section>
            <section className="rounded-2xl border border-border bg-card p-4">
              <h2 className="text-sm font-extrabold">حركة الأموال والصندوق</h2>
              {movements.length ? (
                <div className="mt-3 space-y-2">
                  {movements.slice(0, 30).map((movement) => (
                    <div key={movement.id} className="flex items-center gap-3 rounded-xl bg-surface p-3">
                      <span className={`flex size-8 items-center justify-center rounded-lg ${movement.kind === "income" ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-900"}`}>
                        {movement.kind === "income" ? <ArrowDownLeft className="size-4" /> : <ArrowUpRight className="size-4" />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <strong className="block truncate text-xs">{movement.reason}</strong>
                        <span className="text-[10px] text-muted-foreground">{new Intl.DateTimeFormat("ar-DZ-u-nu-latn", { dateStyle: "medium", timeZone: "Africa/Algiers" }).format(new Date(movement.createdAt))}</span>
                      </span>
                      <strong className="text-xs">{movement.kind === "income" ? "+" : "−"}{money(movement.amount)} دج</strong>
                    </div>
                  ))}
                </div>
              ) : <p className="mt-3 text-xs text-muted-foreground">تظهر هنا الحركات النقدية المسجلة عبر المشتريات والمبيعات والتسويات.</p>}
            </section>
          </section>
        ) : null}
      </main>
      <QworxBottomNav active="orders" />
    </div>
  );
}

function OrderGroup({
  title,
  orders,
  onUpdate,
}: {
  title: string;
  orders: NonNullable<ReturnType<typeof useQworxState>["state"]>["showroomOrders"];
  onUpdate?: (orderId: string, status: "inTransit" | "received") => void;
}) {
  return (
    <section className="rounded-2xl border border-border bg-card p-4">
      <h3 className="text-sm font-extrabold">{title}</h3>
      {orders?.length ? (
        <div className="mt-3 space-y-3">
          {orders.map((order) => (
            <article key={order.id} className="rounded-xl bg-surface p-3" data-testid={`card-showroom-order-${order.id}`}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h4 className="truncate text-xs font-bold">{order.title}</h4>
                  <p className="mt-1 truncate text-[10px] text-muted-foreground">{order.counterpartyName}</p>
                </div>
                <span className="shrink-0 rounded-full bg-card px-2 py-1 text-[10px] font-bold">{order.type === "sale" ? "بيع" : purchaseStatuses[order.status] ?? order.status}</span>
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2 text-[10px]">
                <div><span className="text-muted-foreground">الكمية</span><strong className="mt-1 block">{money(order.quantity)}</strong></div>
                <div><span className="text-muted-foreground">الإجمالي</span><strong className="mt-1 block">{money(order.totalAmount)} دج</strong></div>
                <div><span className="text-muted-foreground">المدفوع</span><strong className="mt-1 block">{money(order.paidAmount)} دج</strong></div>
              </div>
              {order.note ? <p className="mt-2 text-[10px] leading-5 text-muted-foreground">{order.note}</p> : null}
              {order.type === "purchase" && onUpdate && order.status !== "received" ? (
                <div className="mt-3 flex gap-2">
                  {order.status === "preparing" ? <button type="button" onClick={() => onUpdate(order.id, "inTransit")} className="min-h-9 flex-1 rounded-lg border border-border bg-card text-[10px] font-bold">تحديث: قيد النقل</button> : null}
                  <button type="button" onClick={() => onUpdate(order.id, "received")} className="min-h-9 flex-1 rounded-lg bg-primary text-[10px] font-bold text-primary-foreground">تأكيد الاستلام</button>
                </div>
              ) : null}
            </article>
          ))}
        </div>
      ) : <p className="mt-3 text-xs text-muted-foreground">لا توجد سجلات هنا بعد.</p>}
    </section>
  );
}

function SummaryCard({ label, value, positive = false }: { label: string; value: number; positive?: boolean }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <span className="text-[10px] font-semibold text-muted-foreground">{label}</span>
      <strong className={`mt-2 block text-lg ${positive ? "text-emerald-800" : ""}`}>{money(value)} دج</strong>
    </div>
  );
}

function EmptyState({ icon: Icon, title, detail }: { icon: typeof Package; title: string; detail: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-border bg-card px-5 py-9 text-center">
      <Icon className="mx-auto size-7 text-muted-foreground" />
      <h3 className="mt-2 text-sm font-bold">{title}</h3>
      <p className="mt-1 text-xs text-muted-foreground">{detail}</p>
    </div>
  );
}
