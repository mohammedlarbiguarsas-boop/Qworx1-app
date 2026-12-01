import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Boxes, Calculator as CalculatorIcon, CircleDollarSign, Plus, Ruler, Trash2, TriangleAlert } from "lucide-react";
import { useEffect, useState } from "react";

import { WesternNumericInput } from "@/components/WesternNumericInput";
import { useI18n } from "@/lib/i18n";
import {
  calculateComponentConsumption,
  calculateCustomSalePrice,
  convertMaterialQuantity,
  getRequiredMaterialQuantity,
  hasSufficientMaterialStock,
  roundSofaMoney,
  scaleSofaConsumption,
  sofaMaterials,
  type SelectedWorkshopPart,
} from "@/lib/sofa-calculator";
import { useQworxState, type QworxWorkshopModel } from "@/lib/qworx";

export const Route = createFileRoute("/management/calculator")({ component: WorkshopCalculator });

const unitLabels: Record<string, string> = {
  meter: "متر",
  centimeter: "سم",
  board: "لوح",
  box: "علبة",
  piece: "قطعة",
  kg: "كغ",
  liter: "لتر",
  bag: "كيس",
  roll: "رول",
  cm: "سم",
  m: "متر",
};
const num = (value: string | number | null | undefined) => {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
};
const format = (value: number, digits = 2) =>
  new Intl.NumberFormat("fr-DZ", { maximumFractionDigits: digits }).format(
    Number.isFinite(value) ? value : 0,
  );
const cash = (value: number) => `${format(value, 2)} دج`;
const emptyModels: QworxWorkshopModel[] = [];

function partsForModel(model?: QworxWorkshopModel): SelectedWorkshopPart[] {
  return (model?.components ?? []).map((component) => ({
    id: `selected-${component.id}`,
    componentId: component.id,
    quantity: component.defaultQuantity,
    length: component.length,
    lengthUnit: component.lengthUnit,
  }));
}

function WorkshopCalculator() {
  const { dir } = useI18n();
  const { state, isLoading, isError, refetch } = useQworxState(undefined, {
    includeWorkshopCalculator: true,
  });
  const models = state?.workshopModels ?? emptyModels;
  const costs = state?.materialCosts ?? [];
  const inventory = state?.inventory ?? [];
  const [modelId, setModelId] = useState("");
  const model = models.find((item) => item.id === modelId);
  const [selectedParts, setSelectedParts] = useState<SelectedWorkshopPart[]>([]);
  const [orderQuantity, setOrderQuantity] = useState("1");
  const [legacyLength, setLegacyLength] = useState("");
  const [legacyWidth, setLegacyWidth] = useState("");
  const [legacySeats, setLegacySeats] = useState("");
  const [legacyOverrides, setLegacyOverrides] = useState<Record<string, string>>({});
  const [margin, setMargin] = useState("25");
  const [manualSalePrice, setManualSalePrice] = useState("");

  useEffect(() => {
    if (models.length && !modelId) {
      const first = models[0];
      if (!first) return;
      setModelId(first.id);
      setSelectedParts(partsForModel(first));
      setLegacyLength(String(first.standardLengthCm ?? ""));
      setLegacyWidth(String(first.standardWidthCm ?? ""));
      setLegacySeats(String(first.seatCount ?? ""));
    }
  }, [models, modelId]);

  const chooseModel = (id: string) => {
    const next = models.find((entry) => entry.id === id);
    setModelId(id);
    setSelectedParts(partsForModel(next));
    setLegacyLength(String(next?.standardLengthCm ?? ""));
    setLegacyWidth(String(next?.standardWidthCm ?? ""));
    setLegacySeats(String(next?.seatCount ?? ""));
    setLegacyOverrides({});
    setManualSalePrice("");
  };

  const requestedSets = Math.max(1, Math.floor(num(orderQuantity)));
  const hasComponents = !!model?.components?.length;
  const componentResult = model && hasComponents
    ? calculateComponentConsumption(
        model,
        selectedParts.map((part) => ({ ...part, quantity: part.quantity * requestedSets })),
        costs,
      )
    : null;
  const legacyValid =
    !!model &&
    !hasComponents &&
    num(legacyLength) > 0 &&
    num(legacyWidth) > 0 &&
    num(legacySeats) > 0 &&
    num(model.standardLengthCm) > 0 &&
    num(model.standardWidthCm) > 0 &&
    num(model.seatCount) > 0;
  const legacyScaled = legacyValid && model
    ? scaleSofaConsumption(model, {
        lengthCm: num(legacyLength),
        widthCm: num(legacyWidth),
        seatCount: num(legacySeats),
      })
    : null;

  const consumedMaterials = componentResult
    ? [...componentResult.materials.entries()].map(([key, value]) => ({
        key,
        label: value.label,
        quantity: value.quantity,
        unit: value.unit,
      }))
    : legacyScaled
      ? sofaMaterials.map(({ key, label, defaultUnit }) => ({
          key,
          label: costs.find((cost) => cost.materialKey === key)?.label || label,
          quantity: (legacyOverrides[key] === undefined
            ? legacyScaled.quantities[key]
            : Math.max(0, num(legacyOverrides[key]))) * requestedSets,
          unit: defaultUnit,
        }))
      : [];

  const itemized = consumedMaterials.map((material) => {
    const cost = costs.find((entry) => entry.materialKey === material.key);
    const convertedQuantity = cost
      ? convertMaterialQuantity(material.quantity, material.unit, cost.unit)
      : material.quantity;
    const requiredQuantity = getRequiredMaterialQuantity(
      material.quantity,
      convertedQuantity,
    );
    const hasUnitPrice = !!cost && convertedQuantity !== null && Number.isFinite(Number(cost.unitCost));
    const linked = cost?.inventoryItemId
      ? inventory.find((item) => item.id === cost.inventoryItemId)
      : undefined;
    const validLinked = linked && linked.unit === cost?.unit ? linked : undefined;
    const stock = validLinked ? num(validLinked.quantity) : null;
    return {
      ...material,
      quantity: requiredQuantity,
      unit: convertedQuantity === null ? material.unit : (cost?.unit ?? material.unit),
      unitCost: num(cost?.unitCost),
      hasUnitPrice,
      subtotal: hasUnitPrice ? roundSofaMoney((convertedQuantity ?? 0) * num(cost?.unitCost)) : 0,
      incompatible: convertedQuantity === null,
      linked: validLinked,
      stock,
      sufficient: hasSufficientMaterialStock(stock, requiredQuantity),
    };
  });
  const missingPrices = itemized.filter((item) => !item.hasUnitPrice);
  const incompatibleLabels = [
    ...(componentResult?.incompatibleMaterials
      .map((key) => costs.find((cost) => cost.materialKey === key)?.label || key) ?? []),
    ...itemized.filter((item) => item.incompatible).map((item) => item.label),
  ];
  const materialsTotal = roundSofaMoney(itemized.reduce((sum, item) => sum + item.subtotal, 0));
  const componentLabor = componentResult?.laborCost ?? 0;
  const legacyLabor = legacyScaled
    ? legacyScaled.laborCost * requestedSets
    : num(model?.laborCost) * requestedSets;
  const laborTotal = hasComponents ? componentLabor : legacyLabor;
  const price = calculateCustomSalePrice({
    materialsTotal,
    laborCost: laborTotal,
    marginPercent: num(margin),
    manualSalePrice: manualSalePrice.trim() === "" ? null : num(manualSalePrice),
  });
  const validCalculation = !!model && (hasComponents
    ? selectedParts.length > 0 && selectedParts.every((part) => part.quantity > 0)
    : !!legacyScaled);

  const updatePart = (id: string, update: Partial<SelectedWorkshopPart>) => {
    setSelectedParts((current) => current.map((part) =>
      part.id === id ? { ...part, ...update } : part,
    ));
    setManualSalePrice("");
  };

  return (
    <main dir={dir} className="min-h-[100dvh] bg-[#f4f2ec] px-4 pb-24 pt-5 text-[#202a27] sm:px-7 sm:pt-8">
      <div className="mx-auto max-w-5xl">
        <Link to="/management" data-testid="link-management" className="inline-flex items-center gap-2 rounded-full px-1 py-2 text-sm font-semibold text-[#66736d] transition hover:text-[#163d35]">
          <ArrowRight className="size-4 rtl:rotate-180" /> إدارة الورشة
        </Link>
        <header className="mt-5 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold tracking-[0.16em] text-[#aa6547]">تكلفة من واقع الورشة</p>
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">حاسبة الصالون المخصص</h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-[#68736d]">
              اختر الموديل والقطع المطلوبة. تُجمع المواد والعمل تلقائياً مع إمكان تعديل السعر والهامش.
            </p>
          </div>
          <Link to="/management/models" data-testid="link-manage-models" className="inline-flex items-center gap-2 rounded-xl border border-[#cad8ce] bg-[#fbfaf6] px-4 py-3 text-sm font-bold text-[#315d48] hover:bg-[#edf1e9]">
            <Ruler className="size-4" /> النماذج والتكاليف
          </Link>
        </header>

        {isLoading ? (
          <div role="status" data-testid="status-calculator-loading" className="mt-6 grid gap-4 lg:grid-cols-[1.1fr_.9fr]">
            <div className="h-96 animate-pulse rounded-2xl bg-[#e7e8df]" />
            <div className="h-80 animate-pulse rounded-2xl bg-[#e7e8df]" />
            <span className="sr-only">جارٍ تحميل بيانات الحاسبة</span>
          </div>
        ) : isError ? (
          <div className="mt-6 rounded-2xl border border-[#ead5cd] bg-[#fbf2ed] p-6 text-center">
            <p className="font-bold text-[#823f31]">تعذر تحميل بيانات الحاسبة</p>
            <p className="mt-1 text-sm text-[#785d55]">تحقق من الاتصال ثم أعد المحاولة.</p>
            <button type="button" onClick={() => void refetch()} data-testid="button-retry-calculator" className="mt-4 rounded-lg bg-[#17483d] px-4 py-2 text-sm font-bold text-white">إعادة المحاولة</button>
          </div>
        ) : !models.length ? (
          <div className="mt-6 grid justify-items-center rounded-2xl border border-dashed border-[#cfd6cd] bg-[#f8f7f1] px-5 py-12 text-center">
            <span className="flex size-12 items-center justify-center rounded-2xl bg-[#e9ede5] text-[#4e6a59]"><CalculatorIcon className="size-5" /></span>
            <h2 className="mt-4 font-extrabold">أضف موديلك الأول</h2>
            <p className="mt-1 max-w-sm text-sm leading-6 text-[#77817b]">سجّل القطع واستهلاك كل مادة لتبدأ الحاسبة بتجميع التكلفة.</p>
            <Link to="/management/models" data-testid="link-create-model" className="mt-4 rounded-xl bg-[#17483d] px-4 py-3 text-sm font-bold text-white">إعداد موديلات الورشة</Link>
          </div>
        ) : (
          <div className="mt-6 grid items-start gap-4 lg:grid-cols-[1.1fr_.9fr]">
            <section className="space-y-4">
              <article className="rounded-2xl border border-[#e2e3da] bg-[#fbfaf6] p-4 sm:p-5">
                <SectionHeading number="01" title="الموديل والطلب" note="يمكن إدخال عدة قطع وأطوال مختلفة للطلب المخصص." />
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <label className="block text-xs font-bold text-[#65716a]">
                    موديل الورشة
                    <select value={modelId} onChange={(event) => chooseModel(event.target.value)} data-testid="select-calculator-model" className="mt-1.5 h-12 w-full rounded-xl border border-[#dce0d8] bg-[#fffefa] px-3 text-sm">
                      {models.map((item) => <option key={item.id} value={item.id}>{item.name} · {item.sofaType}</option>)}
                    </select>
                  </label>
                  <NumberField label="عدد الأطقم المطلوبة" value={orderQuantity} onChange={setOrderQuantity} testId="input-order-quantity" min="1" step="1" />
                </div>
                {model?.category ? <p className="mt-2 text-xs text-[#77817b]">التصنيف: {model.category}</p> : null}
              </article>

              {hasComponents && model ? (
                <article className="rounded-2xl border border-[#e2e3da] bg-[#fbfaf6] p-4 sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <SectionHeading number="02" title="القطع المطلوبة" note="تُملأ القطع القياسية تلقائياً، ويمكن تغيير عددها وطولها أو حذفها." />
                    <button type="button" onClick={() => {
                      const first = model.components?.[0];
                      if (!first) return;
                      setSelectedParts((current) => [...current, {
                        id: crypto.randomUUID(),
                        componentId: first.id,
                        quantity: 1,
                        length: first.length,
                        lengthUnit: first.lengthUnit,
                      }]);
                    }} className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[#cad8ce] px-3 text-xs font-bold text-[#315d48]">
                      <Plus className="size-4" /> إضافة قطعة
                    </button>
                  </div>
                  <div className="mt-4 space-y-3">
                    {selectedParts.map((part) => {
                      const template = model.components?.find((component) => component.id === part.componentId);
                      return (
                        <div key={part.id} className="grid gap-2 rounded-xl bg-[#f2f1eb] p-3 sm:grid-cols-[1.2fr_.8fr_.8fr_.7fr_auto] sm:items-end">
                          <label className="block text-[11px] font-bold text-[#65716a]">نوع القطعة
                            <select value={part.componentId} onChange={(event) => {
                              const next = model.components?.find((component) => component.id === event.target.value);
                              updatePart(part.id, { componentId: event.target.value, length: next?.length ?? null, lengthUnit: next?.lengthUnit ?? "cm" });
                            }} className="mt-1 h-10 w-full rounded-lg border border-[#dce0d8] bg-[#fffefa] px-2 text-sm">
                              {model.components?.map((component) => <option key={component.id} value={component.id}>{component.name}</option>)}
                            </select>
                          </label>
                          <NumberField label="العدد" value={String(part.quantity)} onChange={(value) => updatePart(part.id, { quantity: num(value) })} testId={`input-part-quantity-${part.id}`} min="1" step="1" />
                          <NumberField label={`الطول (${part.lengthUnit === "cm" ? "سم" : "م"})`} value={part.length === null ? "" : String(part.length)} onChange={(value) => updatePart(part.id, { length: value === "" ? null : num(value) })} testId={`input-part-length-${part.id}`} min="1" step="0.1" />
                          <p className="pb-3 text-[10px] text-[#77817b]">{template?.materialUse.length ?? 0} مواد مسجلة</p>
                          <button type="button" onClick={() => setSelectedParts((current) => current.filter((entry) => entry.id !== part.id))} aria-label="حذف القطعة" className="mb-1 rounded-lg p-2 text-[#985744]"><Trash2 className="size-4" /></button>
                        </div>
                      );
                    })}
                    {!selectedParts.length ? <p className="rounded-lg bg-[#f7eadf] px-3 py-2 text-xs text-[#8c5038]">أضف قطعة واحدة على الأقل لحساب الطلب.</p> : null}
                  </div>
                </article>
              ) : model ? (
                <article className="rounded-2xl border border-[#e2e3da] bg-[#fbfaf6] p-4 sm:p-5">
                  <SectionHeading number="02" title="المقاس المخصص" note="هذا الموديل محفوظ بصيغة قديمة؛ أدخل الأبعاد والمقاعد لتعديل تقديره." />
                  <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                    <NumberField label="الطول (سم)" value={legacyLength} onChange={setLegacyLength} testId="input-calc-length" min="1" />
                    <NumberField label="العرض (سم)" value={legacyWidth} onChange={setLegacyWidth} testId="input-calc-width" min="1" />
                    <NumberField label="عدد المقاعد" value={legacySeats} onChange={setLegacySeats} testId="input-calc-seats" min="1" step="1" />
                  </div>
                </article>
              ) : null}

              <article className="rounded-2xl border border-[#e2e3da] bg-[#fbfaf6] p-4 sm:p-5">
                <SectionHeading number="03" title="استهلاك المواد والتكلفة" note="تُحوّل الأطوال بين السنتيمتر والمتر، ولا يُخصم أي شيء من المخزون." />
                <div className="mt-4 space-y-2">
                  {itemized.map((item) => (
                    <div key={item.key} className="grid grid-cols-[1fr_auto] items-center gap-3 rounded-xl bg-[#f2f1eb] px-3 py-3 sm:grid-cols-[1fr_1fr_1fr]">
                      <div>
                        <p className="text-sm font-bold">{item.label}</p>
                        <p className="mt-0.5 text-[10px] text-[#77817b]">{format(item.quantity, 3)} {unitLabels[item.unit] ?? item.unit}</p>
                      </div>
                      <div className="text-end">
                        {item.hasUnitPrice ? <p className="text-sm font-extrabold">{cash(item.subtotal)}</p> : <p className="text-[10px] font-bold text-[#985744]">سعر الوحدة غير مضبوط</p>}
                        <p className="text-[10px] text-[#77817b]">{format(item.unitCost, 3)} دج / {unitLabels[item.unit] ?? item.unit}</p>
                      </div>
                      <InventoryStatus item={item} />
                    </div>
                  ))}
                  {!itemized.length ? <p className="rounded-xl bg-[#f2f1eb] px-3 py-4 text-sm text-[#77817b]">أدخل قطعاً مسجلة بمواد استهلاكها لعرض الحساب.</p> : null}
                </div>
                {missingPrices.length ? (
                  <p role="alert" data-testid="warning-missing-material-prices" className="mt-3 rounded-xl border border-[#e8c8b9] bg-[#fbf0e8] px-3.5 py-3 text-xs leading-5 text-[#874b35]">
                    التكلفة مؤقتة؛ اضبط سعر وحدة: {missingPrices.map((item) => item.label).join("، ")}.
                  </p>
                ) : null}
                {incompatibleLabels.length ? (
                  <p role="alert" className="mt-3 rounded-xl bg-[#fbf0e8] px-3.5 py-3 text-xs leading-5 text-[#874b35]">
                    تعذر تحويل وحدة هذه المواد تلقائياً: {incompatibleLabels.join("، ")}. وحّد وحدة الاستهلاك مع وحدة سعر المادة.
                  </p>
                ) : null}
                <div className="mt-3 flex items-center justify-between rounded-xl bg-[#e9ede5] px-3 py-3 text-sm">
                  <span className="font-bold text-[#65716a]">مجموع المواد{missingPrices.length ? " · جزئي" : ""}</span>
                  <strong data-testid="text-materials-total" className="tabular-nums">{cash(materialsTotal)}</strong>
                </div>
              </article>
            </section>

            <aside className="lg:sticky lg:top-5">
              <div className="overflow-hidden rounded-2xl bg-[#17483d] text-[#f5f3ea] shadow-sm">
                <div className="border-b border-white/10 p-5 sm:p-6">
                  <div className="flex items-center justify-between">
                    <div><p className="text-xs font-bold tracking-wide text-[#b9c9bd]">ملخص الطلب</p><h2 className="mt-1 text-xl font-extrabold">{model?.name ?? "الطلب الحالي"}</h2></div>
                    <span className="flex size-11 items-center justify-center rounded-xl bg-white/10"><CalculatorIcon className="size-5" /></span>
                  </div>
                  <div className="mt-5 space-y-3 text-sm">
                    <CostLine label={`المواد · ${missingPrices.length ? "جزئية" : "كاملة"}`} value={cash(materialsTotal)} />
                    <CostLine label="أجرة العمل" value={cash(laborTotal)} />
                    <CostLine label={`الكمية · ${requestedSets} طقم`} value={cash(price.trueCost)} />
                  </div>
                  <div className="mt-5 border-t border-white/15 pt-4">
                    <p className="text-xs text-[#c4d1c8]">التكلفة الإجمالية للطلب</p>
                    <p data-testid="text-true-cost" className="mt-1 text-2xl font-extrabold tabular-nums">{cash(price.trueCost)}</p>
                  </div>
                </div>
                <div className="space-y-3 bg-[#103a31] p-5 sm:p-6">
                  <NumberField label="هامش الربح (%)" value={margin} onChange={(value) => { setMargin(value); setManualSalePrice(""); }} testId="input-profit-margin" min="-99" />
                  <NumberField label="سعر البيع الذي تحدده (دج) · اختياري" value={manualSalePrice} onChange={setManualSalePrice} testId="input-custom-sale-price" min="0" />
                  <div>
                    <p className="text-xs font-bold text-[#bed0c3]">{manualSalePrice ? "سعر البيع المعتمد" : "سعر البيع المقترح"}</p>
                    <p data-testid="text-suggested-sale" className="mt-1 text-3xl font-extrabold tabular-nums tracking-tight">{cash(price.salePrice)}</p>
                    <p className="mt-1 text-[11px] text-[#c4d1c8]">المقترح حسب الهامش: {cash(price.suggestedSale)}</p>
                  </div>
                  <div className="flex items-center justify-between rounded-xl bg-white/10 px-3 py-3">
                    <span className="flex items-center gap-2 text-xs font-semibold text-[#d1ddd3]"><CircleDollarSign className="size-4" /> الربح المتوقع</span>
                    <strong data-testid="text-expected-profit" className="tabular-nums">{cash(price.profit)}</strong>
                  </div>
                </div>
              </div>
              {!validCalculation ? <p role="status" data-testid="status-invalid-dimensions" className="mt-3 rounded-xl bg-[#f7eadf] px-4 py-3 text-xs font-semibold text-[#8c5038]">أدخل كمية وأطوالاً صالحة واختر قطعة واحدة على الأقل.</p> : null}
              <p className="mt-3 flex items-start gap-2 text-[11px] leading-5 text-[#77817b]"><Boxes className="mt-0.5 size-4 shrink-0" /> يعرض رصيد المخزون للمقارنة فقط؛ لا يحدث خصم أو حركة إنتاج.</p>
            </aside>
          </div>
        )}
      </div>
    </main>
  );
}

function SectionHeading({ number, title, note }: { number: string; title: string; note: string }) {
  return <div className="flex items-start gap-3"><span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#eee9dc] font-mono text-xs font-bold text-[#8a6741]">{number}</span><div><h2 className="font-extrabold">{title}</h2><p className="mt-1 text-xs leading-5 text-[#77817b]">{note}</p></div></div>;
}

function NumberField({
  label, value, onChange, testId, min = "0", step = "0.01",
}: {
  label: string; value: string; onChange: (value: string) => void; testId: string; min?: string; step?: string;
}) {
  return <label className="block text-xs font-bold text-[#65716a]">{label}<WesternNumericInput min={min} step={step} value={value} onChange={(event) => onChange(event.target.value)} inputMode="decimal" data-testid={testId} className="mt-1.5 h-11 w-full rounded-xl border border-[#dce0d8] bg-[#fffefa] px-3 text-sm tabular-nums text-[#27332e] outline-none focus:border-[#6f9381] focus:ring-2 focus:ring-[#6f9381]/15" /></label>;
}

function InventoryStatus({ item }: {
  item: { linked: { name: string } | undefined; stock: number | null; sufficient: boolean | null; quantity: number };
}) {
  if (!item.linked) return <span className="col-span-2 flex items-center gap-1.5 text-[10px] text-[#8a938d] sm:col-span-1"><Boxes className="size-3.5" /> غير مربوط بالمخزون</span>;
  const short = item.sufficient === false;
  return <span className={`col-span-2 flex items-center gap-1.5 text-[10px] font-semibold sm:col-span-1 ${short ? "text-[#985744]" : "text-[#52715b]"}`}>
    {short ? <TriangleAlert className="size-3.5 shrink-0" /> : <Boxes className="size-3.5 shrink-0" />}
    <span className="truncate">{item.linked.name}: {format(item.stock ?? 0, 2)} متاح / {format(item.quantity, 2)} مطلوب</span>
  </span>;
}

function CostLine({ label, value }: { label: string; value: string }) {
  return <div className="flex items-center justify-between gap-3"><span className="text-[#d0dacf]">{label}</span><strong className="tabular-nums">{value}</strong></div>;
}
