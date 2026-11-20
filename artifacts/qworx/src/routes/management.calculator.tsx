import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Boxes,
  Calculator as CalculatorIcon,
  CircleDollarSign,
  Ruler,
  TriangleAlert,
} from "lucide-react";
import { useEffect, useState } from "react";

import { useI18n } from "@/lib/i18n";
import { useQworxState, type QworxWorkshopModel } from "@/lib/qworx";
import {
  calculateSofaPrice,
  roundSofaMoney,
  scaleSofaConsumption,
  sofaMaterials,
  type SofaMaterialKey,
} from "@/lib/sofa-calculator";

export const Route = createFileRoute("/management/calculator")({ component: WorkshopCalculator });

const units: Record<string, string> = {
  meter: "متر",
  board: "لوح",
  box: "علبة",
  piece: "قطعة",
  kg: "كغ",
};
const num = (value: string | number | null | undefined) => Number(value ?? 0) || 0;
const format = (value: number, digits = 2) =>
  new Intl.NumberFormat("fr-DZ", { maximumFractionDigits: digits }).format(
    Number.isFinite(value) ? value : 0,
  );
const cash = (value: number) => `${format(value, 2)} دج`;

type SponsorMode = "direct" | "campaign";
const emptyModels: QworxWorkshopModel[] = [];

function WorkshopCalculator() {
  const { dir } = useI18n();
  const { state, isLoading, isError, refetch } = useQworxState(undefined, {
    includeWorkshopCalculator: true,
  });
  const models = state?.workshopModels ?? emptyModels;
  const materialCosts = state?.materialCosts ?? [];
  const inventory = state?.inventory ?? [];
  const [modelId, setModelId] = useState("");
  const model = models.find((item) => item.id === modelId);
  const [length, setLength] = useState("");
  const [width, setWidth] = useState("");
  const [seatCount, setSeatCount] = useState("");
  const [quantityOverrides, setQuantityOverrides] = useState<Record<string, string>>({});
  const [sponsorMode, setSponsorMode] = useState<SponsorMode>("direct");
  const [sponsorValue, setSponsorValue] = useState("0");
  const [campaignOrders, setCampaignOrders] = useState("1");
  const [delivery, setDelivery] = useState("0");
  const [margin, setMargin] = useState("25");

  const scaled = model
    ? scaleSofaConsumption(model, {
        lengthCm: num(length),
        widthCm: num(width),
        seatCount: num(seatCount),
      })
    : null;
  const defaults: Record<SofaMaterialKey, number> = scaled?.quantities ?? {
    wood: 0,
    fabric: 0,
    foam: 0,
    glue: 0,
    agrafes: 0,
  };

  useEffect(() => {
    const first = models[0];
    if (first && !modelId) {
      setModelId(first.id);
      setLength(String(first.standardLengthCm));
      setWidth(String(first.standardWidthCm));
      setSeatCount(String(first.seatCount));
    }
  }, [models, modelId]);

  const quantities = Object.fromEntries(
    sofaMaterials.map(({ key }) => [key, quantityOverrides[key] ?? String(defaults[key] ?? 0)]),
  ) as Record<SofaMaterialKey, string>;
  const lengthRatio = scaled?.lengthRatio ?? 0;
  const widthRatio = scaled?.widthRatio ?? 0;
  const seatRatio = scaled?.seatRatio ?? 0;
  const itemized = sofaMaterials.map(({ key, label, defaultUnit }) => {
    const cost = materialCosts.find((row) => row.materialKey === key);
    const qty = Math.max(0, num(quantities[key]));
    const hasUnitPrice =
      !!cost &&
      cost.unitCost !== null &&
      cost.unitCost !== undefined &&
      String(cost.unitCost).trim() !== "";
    const linked = cost?.inventoryItemId
      ? inventory.find((item) => item.id === cost.inventoryItemId)
      : undefined;
    const validLinked = linked && cost?.unit === linked.unit ? linked : undefined;
    const stock = validLinked ? num(validLinked.quantity) : null;
    return {
      key,
      label,
      quantity: qty,
      unit: cost?.unit ?? defaultUnit,
      unitCost: num(cost?.unitCost),
      hasUnitPrice,
      subtotal: hasUnitPrice ? roundSofaMoney(qty * num(cost?.unitCost)) : 0,
      linked: validLinked,
      stock,
      sufficient: stock === null ? null : stock >= qty,
    };
  });
  const missingPrices = itemized.filter((item) => !item.hasUnitPrice);
  const materialsTotal = roundSofaMoney(itemized.reduce((sum, item) => sum + item.subtotal, 0));
  const laborCost = scaled?.laborCost ?? 0;
  const deliveryCost = Math.max(0, num(delivery));
  const price = calculateSofaPrice({
    materialsTotal,
    laborCost,
    sponsorMode,
    sponsorAmount: num(sponsorValue),
    campaignOrders: num(campaignOrders),
    deliveryCost,
    profitMargin: num(margin),
  });
  const { sponsorShare, trueCost, suggestedSale, profit } = price;
  const canCalculate = !!model && num(length) > 0 && num(width) > 0 && num(seatCount) > 0;

  const updateDimension = (field: "length" | "width" | "seatCount", value: string) => {
    setQuantityOverrides({});
    if (field === "length") setLength(value);
    if (field === "width") setWidth(value);
    if (field === "seatCount") setSeatCount(value);
  };
  const chooseModel = (id: string) => {
    setQuantityOverrides({});
    setModelId(id);
    const next = models.find((item) => item.id === id);
    if (next) {
      setLength(String(next.standardLengthCm));
      setWidth(String(next.standardWidthCm));
      setSeatCount(String(next.seatCount));
    }
  };

  return (
    <main
      dir={dir}
      className="min-h-[100dvh] bg-[#f4f2ec] px-4 pb-24 pt-5 text-[#202a27] sm:px-7 sm:pt-8"
    >
      <div className="mx-auto max-w-5xl">
        <Link
          to="/management"
          data-testid="link-management"
          className="inline-flex items-center gap-2 rounded-full px-1 py-2 text-sm font-semibold text-[#66736d] transition hover:text-[#163d35]"
        >
          <ArrowRight className="size-4 rtl:rotate-180" /> إدارة الورشة
        </Link>
        <header className="mt-5 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold tracking-[0.16em] text-[#aa6547]">
              تكلفة من واقع الورشة
            </p>
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">
              حاسبة تسعير الصالون
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-[#68736d]">
              قدّر الاستهلاك والتكلفة الحقيقية، ثم حدّد سعر بيع بهامش واضح.
            </p>
          </div>
          <Link
            to="/management/models"
            data-testid="link-manage-models"
            className="inline-flex items-center gap-2 rounded-xl border border-[#cad8ce] bg-[#fbfaf6] px-4 py-3 text-sm font-bold text-[#315d48] hover:bg-[#edf1e9]"
          >
            <Ruler className="size-4" /> النماذج والتكاليف
          </Link>
        </header>

        {isLoading ? (
          <div
            role="status"
            data-testid="status-calculator-loading"
            className="mt-6 grid gap-4 lg:grid-cols-[1.1fr_.9fr]"
          >
            <div className="h-[520px] animate-pulse rounded-2xl bg-[#e7e8df]" />
            <div className="h-[380px] animate-pulse rounded-2xl bg-[#e7e8df]" />
            <span className="sr-only">جارٍ تحميل بيانات الحاسبة</span>
          </div>
        ) : isError ? (
          <div className="mt-6 rounded-2xl border border-[#ead5cd] bg-[#fbf2ed] p-6 text-center">
            <p className="font-bold text-[#823f31]">تعذر تحميل بيانات الحاسبة</p>
            <p className="mt-1 text-sm text-[#785d55]">تحقق من الاتصال ثم أعد المحاولة.</p>
            <button
              type="button"
              onClick={() => void refetch()}
              data-testid="button-retry-calculator"
              className="mt-4 rounded-lg bg-[#17483d] px-4 py-2 text-sm font-bold text-white"
            >
              إعادة المحاولة
            </button>
          </div>
        ) : !models.length ? (
          <div className="mt-6 grid justify-items-center rounded-2xl border border-dashed border-[#cfd6cd] bg-[#f8f7f1] px-5 py-12 text-center">
            <span className="flex size-12 items-center justify-center rounded-2xl bg-[#e9ede5] text-[#4e6a59]">
              <CalculatorIcon className="size-5" />
            </span>
            <h2 className="mt-4 font-extrabold">أضف نموذجاً قبل التسعير</h2>
            <p className="mt-1 max-w-sm text-sm leading-6 text-[#77817b]">
              الحاسبة تعتمد على استهلاك قياسي محفوظ من ورشتك.
            </p>
            <Link
              to="/management/models"
              data-testid="link-create-model"
              className="mt-4 rounded-xl bg-[#17483d] px-4 py-3 text-sm font-bold text-white"
            >
              إعداد النماذج والتكاليف
            </Link>
          </div>
        ) : (
          <div className="mt-6 grid items-start gap-4 lg:grid-cols-[1.1fr_.9fr]">
            <section className="space-y-4">
              <article className="rounded-2xl border border-[#e2e3da] bg-[#fbfaf6] p-4 sm:p-5">
                <SectionHeading
                  number="01"
                  title="الموديل والمقاس"
                  note="غيّر الأبعاد والمقاعد لتحديث استهلاك المواد تلقائياً."
                />
                <label className="mt-4 block text-xs font-bold text-[#65716a]">
                  النموذج المحفوظ
                  <select
                    value={modelId}
                    onChange={(event) => chooseModel(event.target.value)}
                    data-testid="select-calculator-model"
                    className="mt-1.5 h-12 w-full rounded-xl border border-[#dce0d8] bg-[#fffefa] px-3 text-sm outline-none focus:border-[#6f9381] focus:ring-2 focus:ring-[#6f9381]/15"
                  >
                    {models.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name} · {item.seatCount} مقاعد
                      </option>
                    ))}
                  </select>
                </label>
                {model && (
                  <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-[#f2f1eb] p-3 text-[11px]">
                    <SmallMetric
                      label="القياسي"
                      value={`${model.standardLengthCm} × ${model.standardWidthCm} سم`}
                    />
                    <SmallMetric label="مقاعد قياسية" value={String(model.seatCount)} />
                    <SmallMetric label="عمل قياسي" value={cash(num(model.laborCost))} />
                  </div>
                )}
                <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                  <NumberField
                    label="الطول (سم)"
                    value={length}
                    onChange={(value) => updateDimension("length", value)}
                    testId="input-calc-length"
                    min="1"
                  />
                  <NumberField
                    label="العرض (سم)"
                    value={width}
                    onChange={(value) => updateDimension("width", value)}
                    testId="input-calc-width"
                    min="1"
                  />
                  <NumberField
                    label="عدد المقاعد"
                    value={seatCount}
                    onChange={(value) => updateDimension("seatCount", value)}
                    testId="input-calc-seats"
                    min="1"
                    step="1"
                  />
                </div>
                {model && (
                  <div className="mt-4 grid grid-cols-3 gap-2 border-t border-[#ecebe4] pt-3">
                    <Ratio label="نسبة الطول" value={lengthRatio} testId="ratio-length" />
                    <Ratio label="نسبة العرض" value={widthRatio} testId="ratio-width" />
                    <Ratio label="نسبة المقاعد" value={seatRatio} testId="ratio-seats" />
                    <p className="col-span-3 text-[10px] leading-4 text-[#77817b]">
                      القماش: نسبة الطول × نسبة العرض · الخشب والإسفنج والغراء والدبابيس والعمل:
                      نسبة المقاعد.
                    </p>
                  </div>
                )}
              </article>

              <article className="rounded-2xl border border-[#e2e3da] bg-[#fbfaf6] p-4 sm:p-5">
                <SectionHeading
                  number="02"
                  title="استهلاك المواد"
                  note="الكميات محسوبة من الموديل ويمكن تعديلها لهذا الطلب فقط."
                />
                <div className="mt-4 overflow-hidden rounded-xl border border-[#e8e8df]">
                  {itemized.map((item, index) => (
                    <div
                      key={item.key}
                      className={`grid grid-cols-[1fr_1fr] gap-x-3 gap-y-2 p-3 sm:grid-cols-[.8fr_1fr_1fr_1fr] sm:items-center ${index ? "border-t border-[#ecebe4]" : ""}`}
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-bold">{item.label}</p>
                        <p className="mt-0.5 text-[10px] text-[#77817b]">
                          {format(item.unitCost, 2)} دج / {units[item.unit] ?? item.unit}
                        </p>
                      </div>
                      <label className="text-[10px] font-bold text-[#77817b]">
                        الكمية ({units[item.unit] ?? item.unit})
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          inputMode="decimal"
                          value={quantities[item.key] ?? ""}
                          onChange={(event) =>
                            setQuantityOverrides((current) => ({
                              ...current,
                              [item.key]: event.target.value,
                            }))
                          }
                          data-testid={`input-calc-quantity-${item.key}`}
                          className="mt-1 h-10 w-full rounded-lg border border-[#dce0d8] bg-[#fffefa] px-2 text-sm font-bold tabular-nums text-[#27332e] outline-none focus:border-[#6f9381]"
                        />
                      </label>
                      <div className="text-xs sm:text-end">
                        <span className="text-[10px] text-[#77817b] sm:hidden">تكلفة المادة</span>
                        {item.hasUnitPrice ? (
                          <p className="font-extrabold tabular-nums">{cash(item.subtotal)}</p>
                        ) : (
                          <p
                            data-testid={`warning-price-missing-${item.key}`}
                            className="text-[10px] font-bold text-[#985744]"
                          >
                            سعر الوحدة غير مضبوط
                          </p>
                        )}
                      </div>
                      <InventoryCheck item={item} />
                    </div>
                  ))}
                </div>
                {missingPrices.length > 0 && (
                  <div
                    role="alert"
                    data-testid="warning-missing-material-prices"
                    className="mt-3 rounded-xl border border-[#e8c8b9] bg-[#fbf0e8] px-3.5 py-3"
                  >
                    <p className="text-xs font-extrabold text-[#874b35]">
                      التكلفة غير مكتملة — أسعار الوحدات التالية غير مضبوطة
                    </p>
                    <p className="mt-1 text-xs leading-5 text-[#875d4c]">
                      {missingPrices.map((item) => item.label).join(" · ")}. أضف أسعارها في إعدادات
                      المواد؛ المجموع الحالي يستثني هذه المواد.
                    </p>
                    <Link
                      to="/management/models"
                      data-testid="link-set-missing-prices"
                      className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-[#17483d] underline underline-offset-2"
                    >
                      إعداد أسعار المواد <ArrowRight className="size-3 rtl:rotate-180" />
                    </Link>
                  </div>
                )}
                <div className="mt-3 flex items-center justify-between rounded-xl bg-[#f2f1eb] px-3 py-3 text-sm">
                  <span className="font-bold text-[#65716a]">
                    إجمالي المواد {missingPrices.length > 0 ? "(جزئي)" : ""}
                  </span>
                  <strong data-testid="text-materials-total" className="tabular-nums">
                    {cash(materialsTotal)}
                  </strong>
                </div>
              </article>

              <article className="rounded-2xl border border-[#e2e3da] bg-[#fbfaf6] p-4 sm:p-5">
                <SectionHeading
                  number="03"
                  title="تكاليف الطلب"
                  note="أدخل التكاليف الإضافية المحسوبة على هذه القطعة."
                />
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <span className="block text-xs font-bold text-[#65716a]">حصة الراعي</span>
                    <div className="mt-1.5 grid grid-cols-2 rounded-xl bg-[#f0efe8] p-1">
                      <button
                        type="button"
                        onClick={() => setSponsorMode("direct")}
                        data-testid="button-sponsor-direct"
                        aria-pressed={sponsorMode === "direct"}
                        className={`min-h-10 rounded-lg px-2 text-xs font-bold ${sponsorMode === "direct" ? "bg-[#fbfaf6] text-[#17483d] shadow-sm" : "text-[#77817b]"}`}
                      >
                        حصة لكل صالون
                      </button>
                      <button
                        type="button"
                        onClick={() => setSponsorMode("campaign")}
                        data-testid="button-sponsor-campaign"
                        aria-pressed={sponsorMode === "campaign"}
                        className={`min-h-10 rounded-lg px-2 text-xs font-bold ${sponsorMode === "campaign" ? "bg-[#fbfaf6] text-[#17483d] shadow-sm" : "text-[#77817b]"}`}
                      >
                        إجمالي حملة
                      </button>
                    </div>
                  </div>
                  <NumberField
                    label={
                      sponsorMode === "direct" ? "حصة الراعي للقطعة (دج)" : "إجمالي الحملة (دج)"
                    }
                    value={sponsorValue}
                    onChange={setSponsorValue}
                    testId="input-sponsor-amount"
                    min="0"
                  />
                  {sponsorMode === "campaign" ? (
                    <NumberField
                      label="عدد الصالونات / الطلبات"
                      value={campaignOrders}
                      onChange={setCampaignOrders}
                      testId="input-campaign-orders"
                      min="1"
                      step="1"
                    />
                  ) : (
                    <NumberField
                      label="التوصيل لكل قطعة (دج)"
                      value={delivery}
                      onChange={setDelivery}
                      testId="input-delivery-cost"
                      min="0"
                    />
                  )}
                  {sponsorMode === "campaign" && (
                    <NumberField
                      label="التوصيل لكل قطعة (دج)"
                      value={delivery}
                      onChange={setDelivery}
                      testId="input-delivery-cost"
                      min="0"
                    />
                  )}
                  <NumberField
                    label="هامش الربح (%)"
                    value={margin}
                    onChange={setMargin}
                    testId="input-profit-margin"
                    min="0"
                  />
                  <div className="flex items-end">
                    <p className="w-full rounded-xl bg-[#f2f1eb] px-3 py-3 text-xs text-[#65716a]">
                      حصة الراعي لهذه القطعة{" "}
                      <strong className="float-end tabular-nums text-[#27332e]">
                        {cash(sponsorShare)}
                      </strong>
                    </p>
                  </div>
                </div>
              </article>
            </section>

            <aside className="lg:sticky lg:top-5">
              <div className="overflow-hidden rounded-2xl bg-[#17483d] text-[#f5f3ea] shadow-sm">
                <div className="border-b border-white/10 p-5 sm:p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs font-bold tracking-wide text-[#b9c9bd]">ملخص التسعير</p>
                      <h2 className="mt-1 text-xl font-extrabold">
                        {model?.name ?? "الطلب الحالي"}
                      </h2>
                    </div>
                    <span className="flex size-11 items-center justify-center rounded-xl bg-white/10">
                      <CalculatorIcon className="size-5" />
                    </span>
                  </div>
                  {missingPrices.length > 0 && (
                    <p
                      data-testid="status-provisional-calculation"
                      className="mt-4 rounded-xl border border-[#f0d1a7]/30 bg-[#f0d1a7]/10 px-3 py-2.5 text-xs font-semibold leading-5 text-[#f3d6ae]"
                    >
                      تقدير مؤقت: {missingPrices.map((item) => item.label).join("، ")} بلا سعر وحدة.
                      التكلفة والسعر والربح المقترح أدناه غير نهائية.
                    </p>
                  )}
                  <div className="mt-5 space-y-3 text-sm">
                    <CostLine label="المواد" value={cash(materialsTotal)} />
                    <CostLine
                      label={`العمل (${format(seatRatio, 2)} × القياسي)`}
                      value={cash(laborCost)}
                    />
                    <CostLine label="حصة الراعي" value={cash(sponsorShare)} />
                    <CostLine label="التوصيل" value={cash(deliveryCost)} />
                  </div>
                  <div className="mt-5 border-t border-white/15 pt-4">
                    <div className="flex items-end justify-between gap-3">
                      <div>
                        <p className="text-xs text-[#c4d1c8]">
                          {missingPrices.length ? "التكلفة الحالية · جزئية" : "التكلفة الحقيقية"}
                        </p>
                        <p
                          data-testid="text-true-cost"
                          className="mt-1 text-2xl font-extrabold tabular-nums"
                        >
                          {cash(trueCost)}
                        </p>
                      </div>
                      <span className="rounded-full bg-white/10 px-3 py-1.5 text-[11px] font-bold">
                        لكل صالون
                      </span>
                    </div>
                  </div>
                </div>
                <div className="bg-[#103a31] p-5 sm:p-6">
                  <p className="text-xs font-bold text-[#bed0c3]">
                    {missingPrices.length ? "سعر بيع مؤقت" : "سعر البيع المقترح"} · هامش{" "}
                    {format(Math.max(0, num(margin)), 1)}%
                  </p>
                  <p
                    data-testid="text-suggested-sale"
                    className="mt-2 text-3xl font-extrabold tabular-nums tracking-tight"
                  >
                    {cash(suggestedSale)}
                  </p>
                  <div className="mt-4 flex items-center justify-between rounded-xl bg-white/10 px-3 py-3">
                    <span className="flex items-center gap-2 text-xs font-semibold text-[#d1ddd3]">
                      <CircleDollarSign className="size-4" />{" "}
                      {missingPrices.length ? "الربح المؤقت" : "الربح المتوقع"}
                    </span>
                    <strong data-testid="text-expected-profit" className="tabular-nums">
                      {cash(profit)}
                    </strong>
                  </div>
                </div>
              </div>
              {!canCalculate && (
                <p
                  role="status"
                  data-testid="status-invalid-dimensions"
                  className="mt-3 rounded-xl bg-[#f7eadf] px-4 py-3 text-xs font-semibold text-[#8c5038]"
                >
                  أدخل أبعاداً وعدد مقاعد أكبر من صفر لعرض تقدير دقيق.
                </p>
              )}
              <p className="mt-3 flex items-start gap-2 text-[11px] leading-5 text-[#77817b]">
                <Boxes className="mt-0.5 size-4 shrink-0" /> التحقق من المخزون للعرض فقط. لا يُخصم
                شيء ولا يتم إنشاء سجل إنتاج.
              </p>
            </aside>
          </div>
        )}
      </div>
    </main>
  );
}

function SectionHeading({ number, title, note }: { number: string; title: string; note: string }) {
  return (
    <div className="flex items-start gap-3">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#eee9dc] font-mono text-xs font-bold text-[#8a6741]">
        {number}
      </span>
      <div>
        <h2 className="font-extrabold">{title}</h2>
        <p className="mt-1 text-xs leading-5 text-[#77817b]">{note}</p>
      </div>
    </div>
  );
}

function SmallMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <span className="block text-[#7c857e]">{label}</span>
      <strong className="mt-1 block truncate tabular-nums text-[#35463e]">{value}</strong>
    </div>
  );
}

function NumberField({
  label,
  value,
  onChange,
  testId,
  min = "0",
  step = "0.01",
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  testId: string;
  min?: string;
  step?: string;
}) {
  return (
    <label className="block text-xs font-bold text-[#65716a]">
      {label}
      <input
        type="number"
        min={min}
        step={step}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        inputMode="decimal"
        data-testid={testId}
        className="mt-1.5 h-11 w-full rounded-xl border border-[#dce0d8] bg-[#fffefa] px-3 text-sm tabular-nums text-[#27332e] outline-none focus:border-[#6f9381] focus:ring-2 focus:ring-[#6f9381]/15"
      />
    </label>
  );
}

function Ratio({ label, value, testId }: { label: string; value: number; testId: string }) {
  return (
    <div data-testid={testId} className="rounded-lg bg-[#f2f1eb] px-2.5 py-2">
      <span className="block text-[10px] text-[#77817b]">{label}</span>
      <strong className="mt-1 block font-mono text-xs tabular-nums text-[#35463e]">
        {format(value, 3)}×
      </strong>
    </div>
  );
}

function InventoryCheck({
  item,
}: {
  item: {
    key: string;
    quantity: number;
    unit: string;
    linked: { name: string } | undefined;
    stock: number | null;
    sufficient: boolean | null;
  };
}) {
  if (!item.linked)
    return (
      <span className="col-span-2 flex items-center gap-1.5 text-[10px] text-[#8a938d] sm:col-span-1">
        <Boxes className="size-3.5" /> غير مربوط بالمخزون
      </span>
    );
  const short = item.sufficient === false;
  return (
    <span
      data-testid={`status-stock-${item.key}`}
      className={`col-span-2 flex items-center gap-1.5 text-[10px] font-semibold sm:col-span-1 ${short ? "text-[#985744]" : "text-[#52715b]"}`}
    >
      {short ? (
        <TriangleAlert className="size-3.5 shrink-0" />
      ) : (
        <Boxes className="size-3.5 shrink-0" />
      )}
      <span className="truncate">
        {item.linked.name}: {format(item.stock ?? 0, 2)} متاح / {format(item.quantity, 2)} مطلوب
      </span>
    </span>
  );
}

function CostLine({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-[#d0dacf]">{label}</span>
      <strong className="tabular-nums">{value}</strong>
    </div>
  );
}
