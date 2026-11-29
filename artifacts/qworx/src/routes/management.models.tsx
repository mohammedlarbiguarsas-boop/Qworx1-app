import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  ArrowLeft,
  Boxes,
  Check,
  CircleDollarSign,
  ClipboardList,
  Pencil,
  Plus,
  RefreshCw,
  Sofa,
  Trash2,
  X,
} from "lucide-react";
import { useState, type FormEvent } from "react";
import type { QworxActionAction } from "@workspace/api-client-react";

import { WesternNumericInput } from "@/components/WesternNumericInput";
import { useI18n } from "@/lib/i18n";
import {
  useQworxState,
  type QworxInventoryItem,
  type QworxWorkshopMaterialCost,
  type QworxWorkshopModel,
} from "@/lib/qworx";
import { convertMaterialQuantity, convertUnitPrice, sofaMaterials } from "@/lib/sofa-calculator";

export const Route = createFileRoute("/management/models")({ component: WorkshopModels });

type MaterialKey = string;
type Unit = string;
type ModelType = QworxWorkshopModel["sofaType"];
type ReferenceModelType = "seven_seats" | "six_seats" | "corner_l" | "corner_u" | "other";

const materials: Array<{ key: MaterialKey; label: string; unit: Unit }> = sofaMaterials.map(
  ({ key, label, defaultUnit }) => ({ key, label, unit: defaultUnit }),
);
const units: Array<{ value: Unit; label: string }> = [
  { value: "meter", label: "متر" },
  { value: "centimeter", label: "سنتيمتر" },
  { value: "board", label: "لوح" },
  { value: "box", label: "علبة" },
  { value: "piece", label: "قطعة" },
  { value: "kg", label: "كغ" },
  { value: "liter", label: "لتر" },
  { value: "bag", label: "كيس" },
  { value: "roll", label: "رول" },
];
const inventoryUnits = units.filter((unit) => unit.value !== "centimeter");
const sofaTypes: Array<{ value: ModelType; label: string }> = [
  { value: "7-seat", label: "7 مقاعد" },
  { value: "6-seat", label: "6 مقاعد" },
  { value: "L", label: "زاوية L" },
  { value: "U", label: "زاوية U" },
  { value: "seven_seats", label: "7 مقاعد" },
  { value: "six_seats", label: "6 مقاعد" },
  { value: "corner_l", label: "زاوية L" },
  { value: "corner_u", label: "زاوية U" },
  { value: "other", label: "نوع آخر" },
  { value: "طاولة و6 كراسي", label: "طاولة و6 كراسي" },
  { value: "بوف", label: "بوف" },
  { value: "طابل باز", label: "طابل باز" },
  { value: "قطعة مفردة", label: "قطعة مفردة" },
];
const modelFields = sofaMaterials.map(({ field, key: material, label }) => ({
  key: field,
  label,
  material,
}));

const numeric = (value: string | number | null | undefined) => Number(value ?? 0) || 0;
const money = (value: string | number) =>
  new Intl.NumberFormat("fr-DZ", { maximumFractionDigits: 2 }).format(numeric(value));
const unitLabel = (unit: string) => units.find((entry) => entry.value === unit)?.label ?? unit;

function WorkshopModels() {
  const { dir } = useI18n();
  const { state, action, isLoading, isError, refetch } = useQworxState(undefined, {
    includeWorkshopCalculator: true,
  });
  const [editing, setEditing] = useState<QworxWorkshopModel | null>(null);
  const [creating, setCreating] = useState(false);
  const [notice, setNotice] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const models = state?.workshopModels ?? [];
  const costs = state?.materialCosts ?? [];
  const inventory = state?.inventory ?? [];
  const workshopInventory = inventory.filter((item) => item.category !== "منتجات جاهزة");
  const materialOptions = [
    ...materials,
    ...costs
      .filter((cost) => !materials.some((material) => material.key === cost.materialKey))
      .map((cost) => ({ key: cost.materialKey, label: cost.label || cost.materialKey, unit: cost.unit })),
  ];
  const busy = action.isPending;

  const run = async (
    actionName: QworxActionAction,
    data: Record<string, unknown>,
    text: string,
  ) => {
    setNotice(null);
    try {
      await action.mutateAsync({ data: { action: actionName, data } });
      setNotice({ kind: "success", text });
      return true;
    } catch {
      setNotice({ kind: "error", text: "تعذر حفظ التغيير. تحقق من البيانات وحاول مجدداً." });
      return false;
    }
  };

  const removeModel = async (model: QworxWorkshopModel) => {
    if (!window.confirm(`حذف نموذج «${model.name || "بلا اسم"}»؟ لا يمكن التراجع عن هذا الإجراء.`)) return;
    await run("deleteWorkshopModel", { modelId: model.id }, "تم حذف النموذج.");
  };

  const saveMaterial = async (event: FormEvent<HTMLFormElement>, materialKey: MaterialKey) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const unit = String(form.get("unit")) as Unit;
    const linkedId = String(form.get("inventoryItemId") || "");
    const linkedItem = inventory.find((item) => item.id === linkedId);
    const packageQuantity = Number(form.get("packageQuantity"));
    const packageTotal = Number(form.get("packageTotal"));
    const material = materialOptions.find((entry) => entry.key === materialKey);
    if (linkedItem && linkedItem.unit !== unit) {
      setNotice({ kind: "error", text: "وحدة مادة المخزون لا تطابق وحدة التكلفة المختارة." });
      return;
    }
    if (
      !Number.isFinite(packageQuantity) ||
      packageQuantity <= 0 ||
      !Number.isFinite(packageTotal) ||
      packageTotal < 0
    ) {
      setNotice({ kind: "error", text: "أدخل كمية العبوة أكبر من صفر وسعراً إجمالياً صالحاً." });
      return;
    }
    await run(
      "saveWorkshopMaterialCost",
      {
        materialKey,
        unit,
        label: material?.label ?? materialKey,
        unitCost: packageTotal / packageQuantity,
        inventoryItemId: linkedId || null,
      },
      `تم حفظ سعر الوحدة: ${money(packageTotal / packageQuantity)} دج.`,
    );
  };

  const addWizardMaterial = async (
    input: {
      name: string;
      category: string;
      unit: string;
      quantity: number;
      minimumQuantity: number;
      packageQuantity: number;
      packageTotal: number;
    },
    existingItem?: QworxInventoryItem,
  ): Promise<{ item: QworxInventoryItem | null; error?: string }> => {
    let item = existingItem ?? null;
    try {
      if (!item) {
        const response = await action.mutateAsync({
          data: {
            action: "addInventoryItem",
            data: {
              name: input.name,
              category: input.category,
              unit: input.unit,
              quantity: input.quantity,
              minimumQuantity: input.minimumQuantity,
            },
          },
        });
        const result = (response as { result?: { item?: QworxInventoryItem } }).result;
        item = result?.item ?? null;
        if (!item?.id) return { item: null, error: "تعذر إضافة المادة إلى المخزون." };
      }

      await action.mutateAsync({
        data: {
          action: "saveWorkshopMaterialCost",
          data: {
            materialKey: `inventory_${item.id}`,
            label: item.name,
            unit: item.unit,
            unitCost: input.packageTotal / input.packageQuantity,
            inventoryItemId: item.id,
          },
        },
      });
      await refetch();
      setNotice({ kind: "success", text: `تمت إضافة ${item.name} إلى المخزون.` });
      return { item };
    } catch {
      return {
        item,
        error: item
          ? "أُضيفت المادة للمخزون، لكن تعذر حفظ سعر الشراء. أعد المحاولة."
          : "تعذرت إضافة المادة. تحقق من البيانات وحاول مجدداً.",
      };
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
            <p className="text-xs font-bold tracking-[0.16em] text-[#aa6547]">معايير الورشة</p>
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">
              نماذج الصالونات
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-[#68736d]">
              سجّل استهلاك كل موديل وتكلفة الوحدة التي تشتري بها موادك. الحسابات مبنية على استهلاك
              ورشتك.
            </p>
          </div>
          <Link
            to="/management/calculator"
            data-testid="link-open-calculator"
            className="inline-flex items-center gap-2 rounded-xl bg-[#17483d] px-4 py-3 text-sm font-bold text-[#f8f6ef] transition hover:bg-[#103a31]"
          >
            <CircleDollarSign className="size-4" /> حاسبة التسعير
          </Link>
        </header>

        {notice && <Notice notice={notice} onClose={() => setNotice(null)} />}

        <section className="mt-7" aria-labelledby="model-list-title">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 id="model-list-title" className="text-lg font-extrabold">
                النماذج المحفوظة
              </h2>
              <p className="mt-1 text-xs text-[#77817b]">{models.length} نموذج مسجل</p>
            </div>
            {!creating && !editing && (
              <button
                type="button"
                data-testid="button-add-model"
                onClick={() => setCreating(true)}
                className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[#cad8ce] bg-[#e8efe8] px-4 text-sm font-bold text-[#315d48] hover:bg-[#dfe9df]"
              >
                <Plus className="size-4" /> نموذج جديد
              </button>
            )}
          </div>
          {creating && !editing ? (
            <ReferenceModelWizard
              key="new-model-wizard"
              inventory={workshopInventory}
              costs={costs}
              busy={busy}
              onCancel={() => setCreating(false)}
              onAddMaterial={addWizardMaterial}
              onSave={async (data) => {
                const success = await run("saveWorkshopModel", data, "تم حفظ الموديل");
                if (success) setCreating(false);
              }}
            />
          ) : editing ? (
            <ModelForm
              key={editing.id}
              model={editing}
              costs={costs}
              busy={busy}
              onCancel={() => {
                setCreating(false);
                setEditing(null);
              }}
              onSave={async (data) => {
                const success = await run(
                  "saveWorkshopModel",
                  { modelId: editing.id, ...data },
                  "تم تحديث النموذج.",
                );
                if (success) {
                  setCreating(false);
                  setEditing(null);
                }
              }}
            />
          ) : null}
          {isLoading ? (
            <div
              role="status"
              data-testid="status-models-loading"
              className="grid gap-3 sm:grid-cols-2"
            >
              {[0, 1].map((item) => (
                <div key={item} className="h-44 animate-pulse rounded-2xl bg-[#e7e8df]" />
              ))}
              <span className="sr-only">جارٍ تحميل النماذج</span>
            </div>
          ) : isError ? (
            <LoadError onRetry={() => void refetch()} />
          ) : models.length ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {models.map((model) => (
                <ModelCard
                  key={model.id}
                  model={model}
                  costs={costs}
                  busy={busy}
                  onEdit={() => {
                    setEditing(model);
                    setCreating(false);
                  }}
                  onDelete={() => void removeModel(model)}
                />
              ))}
            </div>
          ) : (
            <EmptyModels onCreate={() => setCreating(true)} />
          )}
        </section>

        <section className="mt-9" aria-labelledby="cost-settings-title">
          <div className="mb-3 flex items-end justify-between gap-3">
            <div>
              <p className="text-xs font-bold tracking-wide text-[#aa6547]">تكاليف مشتركة</p>
              <h2 id="cost-settings-title" className="mt-1 text-xl font-extrabold">
                سعر وحدة المواد
              </h2>
              <p className="mt-1 text-sm text-[#77817b]">
                تُستخدم هذه الأسعار لحساب تكلفة كل نموذج والطلب.
              </p>
            </div>
            <span className="hidden items-center gap-2 rounded-full border border-[#d9ded5] bg-[#fbfaf6] px-3 py-2 text-xs font-bold text-[#52645c] sm:inline-flex">
              <span className="size-2 rounded-full bg-[#56816e]" /> الأسعار بالدينار · DZD
            </span>
          </div>
          {isLoading ? (
            <div role="status" className="space-y-2">
              {[0, 1, 2, 3, 4].map((item) => (
                <div key={item} className="h-20 animate-pulse rounded-xl bg-[#e7e8df]" />
              ))}
              <span className="sr-only">جارٍ تحميل الأسعار</span>
            </div>
          ) : isError ? (
            <LoadError onRetry={() => void refetch()} />
          ) : (
            <div className="overflow-hidden rounded-2xl border border-[#e2e3da] bg-[#fbfaf6]">
              {materialOptions.map((material, index) => {
                const row = costs.find((cost) => cost.materialKey === material.key);
                return (
                  <MaterialCostRow
                    key={material.key}
                    material={material}
                    row={row}
                    inventory={inventory}
                    busy={busy}
                    onSave={(event) => void saveMaterial(event, material.key)}
                    isLast={index === materialOptions.length - 1}
                  />
                );
              })}
            </div>
          )}
          <form
            className="mt-4 grid gap-3 rounded-2xl border border-dashed border-[#cad8ce] bg-[#f8f7f1] p-4 sm:grid-cols-[1.2fr_1fr_1fr_1fr_auto] sm:items-end"
            onSubmit={(event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              const label = String(form.get("newMaterialName") ?? "").trim();
              const unit = String(form.get("newMaterialUnit")) as Unit;
              const packageQuantity = Number(form.get("newMaterialPackageQuantity"));
              const packageTotal = Number(form.get("newMaterialPackageTotal"));
              if (!label || !Number.isFinite(packageQuantity) || packageQuantity <= 0 ||
                !Number.isFinite(packageTotal) || packageTotal < 0) {
                setNotice({ kind: "error", text: "أدخل اسم المادة وكمية العبوة وسعرها الإجمالي." });
                return;
              }
              const materialKey = `custom_${crypto.randomUUID()}`;
              void run("saveWorkshopMaterialCost", {
                materialKey,
                label,
                unit,
                unitCost: packageTotal / packageQuantity,
                inventoryItemId: null,
              }, `تمت إضافة ${label} وحساب سعر الوحدة.`);
              event.currentTarget.reset();
            }}
          >
            <label className="block text-xs font-bold text-[#65716a]">
              مادة جديدة
              <input name="newMaterialName" required maxLength={100} placeholder="مثال: موتيف MDF" className="mt-1.5 h-11 w-full rounded-xl border border-[#dce0d8] bg-[#fffefa] px-3 text-sm" />
            </label>
            <label className="block text-xs font-bold text-[#65716a]">
              وحدة الحساب
              <input name="newMaterialUnit" list="workshop-material-units" defaultValue="piece" required maxLength={24} placeholder="مثال: سنتيمتر أو لوح" className="mt-1.5 h-11 w-full rounded-xl border border-[#dce0d8] bg-[#fffefa] px-3 text-sm" />
            </label>
            <label className="block text-xs font-bold text-[#65716a]">
              عدد الوحدات في العبوة
              <WesternNumericInput name="newMaterialPackageQuantity" min="0.001" step="0.001" required defaultValue="1" className="mt-1.5 h-11 w-full rounded-xl border border-[#dce0d8] bg-[#fffefa] px-3 text-sm" />
            </label>
            <label className="block text-xs font-bold text-[#65716a]">
              سعر العبوة الإجمالي (دج)
              <WesternNumericInput name="newMaterialPackageTotal" min="0" step="0.01" required defaultValue="0" className="mt-1.5 h-11 w-full rounded-xl border border-[#dce0d8] bg-[#fffefa] px-3 text-sm" />
            </label>
            <button type="submit" disabled={busy} className="inline-flex min-h-11 items-center justify-center gap-2 self-end rounded-xl bg-[#17483d] px-4 text-xs font-bold text-white disabled:opacity-60">
              <Plus className="size-4" /> إضافة مادة
            </button>
          </form>
          <datalist id="workshop-material-units">{units.map((unit) => <option key={unit.value} value={unit.value}>{unit.label}</option>)}</datalist>
          <p className="mt-3 flex items-start gap-2 text-xs leading-5 text-[#77817b]">
            <Boxes className="mt-0.5 size-4 shrink-0" />
            ربط المادة بالمخزون للمطابقة فقط؛ الحاسبة لا تخصم الكميات ولا تنشئ طلب إنتاج.
          </p>
        </section>
      </div>
    </main>
  );
}

type WizardMaterialDraft = {
  name: string;
  category: string;
  unit: string;
  quantity: number;
  minimumQuantity: number;
  packageQuantity: number;
  packageTotal: number;
};

function ReferenceModelWizard({
  inventory,
  costs,
  busy,
  onCancel,
  onSave,
  onAddMaterial,
}: {
  inventory: QworxInventoryItem[];
  costs: QworxWorkshopMaterialCost[];
  busy: boolean;
  onCancel: () => void;
  onSave: (data: Record<string, unknown>) => Promise<void>;
  onAddMaterial: (
    input: WizardMaterialDraft,
    existingItem?: QworxInventoryItem,
  ) => Promise<{ item: QworxInventoryItem | null; error?: string }>;
}) {
  const [step, setStep] = useState(1);
  const [type, setType] = useState<ReferenceModelType | null>(null);
  const [otherType, setOtherType] = useState("");
  const [name, setName] = useState("");
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [laborCost, setLaborCost] = useState("0");
  const [error, setError] = useState("");
  const [sheetOpen, setSheetOpen] = useState(false);
  const [priceTarget, setPriceTarget] = useState<QworxInventoryItem | null>(null);

  const orderedInventory = [...inventory].sort(
    (left, right) => inventoryPriority(left) - inventoryPriority(right),
  );
  const priceFor = (item: QworxInventoryItem) =>
    costs.find((cost) => cost.inventoryItemId === item.id && cost.unit === item.unit);
  const picked = orderedInventory.filter((item) => (quantities[item.id] ?? 0) > 0);
  const materialTotal = picked.reduce((total, item) => {
    const cost = priceFor(item);
    return total + (quantities[item.id] ?? 0) * numeric(cost?.unitCost);
  }, 0);
  const labor = Math.max(0, Number(laborCost) || 0);
  const selectedTypeLabel =
    type === "other"
      ? otherType.trim()
      : typeOptions.find((option) => option.value === type)?.label ?? "";

  const chooseStep = (nextStep: number) => {
    setError("");
    setStep(nextStep);
  };

  const adjustQuantity = (item: QworxInventoryItem, direction: -1 | 1) => {
    const stepSize = isMeterUnit(item.unit) ? 0.5 : 1;
    setQuantities((current) => {
      const next = Math.max(
        0,
        Math.round(((current[item.id] ?? 0) + direction * stepSize) * 10) / 10,
      );
      return { ...current, [item.id]: next };
    });
  };

  const submit = async () => {
    setError("");
    if (!type) {
      setError("اختر نوع الصالون");
      setStep(1);
      return;
    }
    if (type === "other" && !otherType.trim()) {
      setError("اكتب نوع الصالون");
      setStep(1);
      return;
    }
    if (!picked.length) {
      setError("حدّد استهلاك مادة واحدة على الأقل من المخزون.");
      setStep(3);
      return;
    }
    const missingPrices = picked.filter((item) => !priceFor(item));
    if (missingPrices.length) {
      setError("سجّل سعر الشراء للمواد المحددة أولاً.");
      setStep(3);
      return;
    }
    await onSave({
      name: name.trim() || null,
      category: type === "other" ? otherType.trim() : "",
      type,
      typeLabel: type === "other" ? otherType.trim() : "",
      sofaType: type,
      standardLengthCm: null,
      standardWidthCm: null,
      seatCount: null,
      woodQuantity: 0,
      fabricQuantity: 0,
      foamQuantity: 0,
      glueQuantity: 0,
      agrafesQuantity: 0,
      laborCost: labor,
      materialItems: picked.map((item) => ({
        materialId: item.id,
        quantity: quantities[item.id] ?? 0,
      })),
      components: [
        {
          id: crypto.randomUUID(),
          name: selectedTypeLabel || "الصالون",
          defaultQuantity: 1,
          length: null,
          lengthUnit: "cm",
          laborCost: labor,
          materialUse: picked.map((item) => ({
            materialKey: priceFor(item)!.materialKey,
            quantity: quantities[item.id] ?? 0,
            unit: item.unit,
            scaleWithLength: false,
          })),
        },
      ],
    });
  };

  const handleAddMaterial = async (draft: WizardMaterialDraft, existing?: QworxInventoryItem) => {
    const result = await onAddMaterial(draft, existing);
    if (result.error) {
      return { success: false, item: result.item, error: result.error };
    }
    setError("");
    setSheetOpen(false);
    setPriceTarget(null);
    return { success: true, item: result.item };
  };

  return (
    <section
      data-testid="wizard-reference-model"
      className="mx-auto mb-5 max-w-md rounded-2xl border border-[#dce0d8] bg-[#fbfaf6] shadow-sm"
    >
      <div className="px-4 pb-5 pt-4 sm:px-5">
        <div className="mb-4 flex items-center justify-between gap-3">
          {step === 1 ? (
            <button
              type="button"
              onClick={onCancel}
              aria-label="إلغاء وإغلاق"
              data-testid="button-cancel-model-wizard"
              className="flex size-12 items-center justify-center rounded-xl border border-[#e2e3da] text-[#64736b]"
            >
              <X className="size-5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => chooseStep(step - 1)}
              aria-label="الرجوع للخطوة السابقة"
              data-testid={`button-back-model-step-${step}`}
              className="flex size-12 items-center justify-center rounded-xl border border-[#e2e3da] text-[#64736b]"
            >
              <ArrowLeft className="size-5 rtl:rotate-180" />
            </button>
          )}
          <p className="text-sm font-extrabold text-[#43544b]" data-testid="text-model-wizard-step">
            الخطوة {step} من 4
          </p>
          <span className="size-12" aria-hidden="true" />
        </div>

        <div className="grid grid-cols-4 gap-2" aria-label={`تقدم النموذج: ${step} من 4`}>
          {[1, 2, 3, 4].map((part) => (
            <span
              key={part}
              data-testid={`progress-model-step-${part}`}
              className={`h-2 rounded-full ${part <= step ? "bg-[#47805e]" : "bg-[#e3e6df]"}`}
            />
          ))}
        </div>

        <div className="min-h-[360px] pt-6">
          {step === 1 ? (
            <>
              <h3 data-testid="heading-model-wizard-type" className="text-2xl font-extrabold leading-tight">شنو نوع الصالون؟</h3>
              <div className="mt-5 grid grid-cols-2 gap-3">
                {typeOptions.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={type === option.value}
                    data-testid={`button-model-type-${option.value}`}
                    onClick={() => {
                      setType(option.value);
                      setError("");
                    }}
                    className={`min-h-[76px] rounded-2xl border-2 px-3 text-base font-extrabold transition ${
                      type === option.value
                        ? "border-[#4d8b61] bg-[#e6f2e7] text-[#285a3b]"
                        : "border-[#e1e4dc] bg-white text-[#34433b]"
                    } ${option.value === "other" ? "col-span-2" : ""}`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
              {type === "other" ? (
                <label className="mt-4 block text-base font-bold">
                  اكتب النوع
                  <input
                    value={otherType}
                    onChange={(event) => setOtherType(event.target.value)}
                    maxLength={80}
                    placeholder="مثال: طاولة و6 كراسي"
                    data-testid="input-model-other-type"
                    className="mt-2 h-14 w-full rounded-xl border border-[#dce0d8] bg-white px-4 text-base outline-none focus:border-[#5d906f]"
                  />
                </label>
              ) : null}
            </>
          ) : null}

          {step === 2 ? (
            <>
              <h3 data-testid="heading-model-wizard-name" className="text-2xl font-extrabold leading-tight">شنو اسم الموديل؟</h3>
              <label className="mt-7 block text-base font-bold">
                اسم الموديل
                <input
                  autoFocus
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  maxLength={80}
                  placeholder="مثال: فيرونا"
                  data-testid="input-model-wizard-name"
                  className="mt-3 h-16 w-full rounded-2xl border border-[#dce0d8] bg-white px-4 text-xl outline-none focus:border-[#5d906f]"
                />
              </label>
              <button
                type="button"
                onClick={() => {
                  setName("");
                  chooseStep(3);
                }}
                data-testid="button-skip-model-name"
                className="mt-5 min-h-12 rounded-lg px-2 text-base font-bold text-[#587463] underline underline-offset-4"
              >
                تخطّى، بلا اسم
              </button>
            </>
          ) : null}

          {step === 3 ? (
            <>
              <h3 data-testid="heading-model-wizard-materials" className="text-2xl font-extrabold leading-tight">شنو استهلكت في هذا الصالون؟</h3>
              {orderedInventory.length ? (
                <div className="mt-4 space-y-2.5">
                  {orderedInventory.map((item) => {
                    const value = quantities[item.id] ?? 0;
                    const cost = priceFor(item);
                    const stepSize = isMeterUnit(item.unit) ? 0.5 : 1;
                    return (
                      <article
                        key={item.id}
                        data-testid={`row-model-material-${item.id}`}
                        className="flex min-h-[76px] items-center gap-2 rounded-2xl border border-[#e4e6df] bg-white px-3 py-2"
                      >
                        <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[#f0eee5] text-[#65704f]">
                          <Boxes className="size-5" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-base font-extrabold">{item.name}</p>
                          <p className="mt-0.5 text-xs text-[#738078]">
                            {unitLabel(item.unit)}
                            {cost ? ` · ${money(cost.unitCost)} دج / ${unitLabel(cost.unit)}` : null}
                          </p>
                          {!cost ? (
                            <button
                              type="button"
                              onClick={() => {
                                setPriceTarget(item);
                                setSheetOpen(true);
                                setError("");
                              }}
                              data-testid={`button-register-material-price-${item.id}`}
                              className="mt-1 min-h-8 text-xs font-bold text-[#a05f36] underline underline-offset-2"
                            >
                              سجّل سعر الشراء
                            </button>
                          ) : null}
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            onClick={() => adjustQuantity(item, 1)}
                            aria-label={`زيادة استهلاك ${item.name}`}
                            data-testid={`button-increase-material-${item.id}`}
                            className="flex size-12 items-center justify-center rounded-xl bg-[#e8f0e8] text-[#315d40]"
                          >
                            <Plus className="size-6" />
                          </button>
                          <span
                            data-testid={`text-material-quantity-${item.id}`}
                            className="w-10 text-center text-lg font-extrabold tabular-nums"
                          >
                            {Number(value.toFixed(1))}
                          </span>
                          <button
                            type="button"
                            onClick={() => adjustQuantity(item, -1)}
                            aria-label={`إنقاص استهلاك ${item.name}`}
                            data-testid={`button-decrease-material-${item.id}`}
                            className="flex size-12 items-center justify-center rounded-xl bg-[#f1f1eb] text-[#58655d]"
                          >
                            <span className="text-2xl leading-none">−</span>
                          </button>
                        </div>
                        <span className="sr-only">الزيادة بمقدار {stepSize}</span>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <div className="mt-5 rounded-2xl border border-dashed border-[#c9d5ca] bg-[#f4f7f1] px-4 py-6 text-center">
                  <ClipboardList className="mx-auto size-8 text-[#65806d]" />
                  <p className="mt-3 text-base font-bold">ما عندكش مواد في المخزون. زيد أول مادة.</p>
                </div>
              )}
              <button
                type="button"
                onClick={() => {
                  setPriceTarget(null);
                  setSheetOpen(true);
                  setError("");
                }}
                data-testid="button-add-material-from-wizard"
                className="mt-4 flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[#8da991] bg-[#f7f9f4] px-3 text-base font-extrabold text-[#42694e]"
              >
                <Plus className="size-5" /> زيد مادة أخرى
              </button>
              {error ? <p role="alert" className="mt-3 text-sm font-bold text-[#963d2e]">{error}</p> : null}
              {picked.some((item) => !priceFor(item)) ? (
                <p className="mt-3 text-sm leading-6 text-[#8b633d]">
                  أدخل سعر الشراء للمواد المحددة حتى يظهر مجموع التكلفة بدقة.
                </p>
              ) : null}
            </>
          ) : null}

          {step === 4 ? (
            <>
              <h3 data-testid="heading-model-wizard-labor" className="text-2xl font-extrabold leading-tight">كم الأجرة؟</h3>
              <label className="mt-6 block text-base font-bold">
                أجرة الخدمة للصالون
                <div className="mt-3 flex h-16 items-center rounded-2xl border border-[#dce0d8] bg-white px-4 focus-within:border-[#5d906f]">
                  <WesternNumericInput
                    inputMode="decimal"
                    min="0"
                    step="1"
                    value={laborCost}
                    onChange={(event) => setLaborCost(event.target.value)}
                    data-testid="input-model-labor-cost"
                    className="h-full min-w-0 flex-1 bg-transparent text-2xl font-extrabold tabular-nums outline-none"
                  />
                  <span className="text-lg font-extrabold text-[#68756d]">دج</span>
                </div>
              </label>
              <div className="mt-6 space-y-3 rounded-2xl bg-[#f1f3ed] p-4" data-testid="summary-model-cost">
                <CostSummaryLine label="تكلفة المواد (من المخزون)" value={`${money(materialTotal)} دج`} />
                <CostSummaryLine label="الأجرة" value={`${money(labor)} دج`} />
                <div className="border-t border-[#d9ded5] pt-3">
                  <CostSummaryLine
                    label="تكلفة الصالون"
                    value={`${money(materialTotal + labor)} دج`}
                    strong
                  />
                </div>
              </div>
            </>
          ) : null}
        </div>

        {error && step !== 3 ? (
          <p role="alert" className="mb-3 text-sm font-bold text-[#963d2e]">{error}</p>
        ) : null}
      </div>

      <div className="sticky bottom-0 border-t border-[#e6e8e1] bg-[#fbfaf6]/95 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur sm:px-5">
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            if (step === 1) {
              if (!type) {
                setError("اختر نوع الصالون");
                return;
              }
              if (type === "other" && !otherType.trim()) {
                setError("اكتب نوع الصالون");
                return;
              }
              chooseStep(2);
            } else if (step === 2) {
              chooseStep(3);
            } else if (step === 3) {
              if (!picked.length) {
                setError("حدّد استهلاك مادة واحدة على الأقل من المخزون.");
                return;
              }
              const unpriced = picked.some((item) => !priceFor(item));
              if (unpriced) {
                setError("سجّل سعر الشراء للمواد المحددة أولاً.");
                return;
              }
              chooseStep(4);
            } else {
              void submit();
            }
          }}
          data-testid={step === 4 ? "button-save-model-wizard" : `button-next-model-step-${step}`}
          className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-[#17483d] px-5 text-lg font-extrabold text-white disabled:cursor-wait disabled:opacity-60"
        >
          {busy ? (
            <>
              <RefreshCw className="size-5 animate-spin" /> جارٍ الحفظ…
            </>
          ) : step === 4 ? (
            <>
              <Check className="size-5" /> حفظ النموذج
            </>
          ) : (
            "التالي"
          )}
        </button>
      </div>

      {sheetOpen ? (
        <WizardMaterialSheet
          busy={busy}
          initialItem={priceTarget}
          onClose={() => {
            setSheetOpen(false);
            setPriceTarget(null);
          }}
          onSave={handleAddMaterial}
        />
      ) : null}
    </section>
  );
}

const typeOptions: Array<{ value: ReferenceModelType; label: string }> = [
  { value: "seven_seats", label: "7 مقاعد" },
  { value: "six_seats", label: "6 مقاعد" },
  { value: "corner_l", label: "زاوية L" },
  { value: "corner_u", label: "زاوية U" },
  { value: "other", label: "نوع آخر" },
];

const inventoryPriority = (item: QworxInventoryItem) => {
  const value = `${item.name} ${item.category}`.toLocaleLowerCase();
  if (item.category === "wood" || /حطب|خشب|wood/.test(value)) return 0;
  if (item.category === "foam" || /إسفنج|اسفنج|foam/.test(value)) return 1;
  if (item.category === "fabric" || /قماش|fabric/.test(value)) return 2;
  if (/غراء|لزاقة|glue/.test(value)) return 3;
  if (/agraf|غاف|agrafe|إيقاف/.test(value)) return 4;
  if (/أرجل|رجل|legs?/.test(value)) return 5;
  return 6;
};

const isMeterUnit = (unit: string) => ["meter", "m", "متر"].includes(unit);

function CostSummaryLine({
  label,
  value,
  strong = false,
}: {
  label: string;
  value: string;
  strong?: boolean;
}) {
  return (
    <div className={`flex items-center justify-between gap-3 ${strong ? "text-lg font-extrabold" : "text-base font-semibold"}`}>
      <span>{label}</span>
      <span className="shrink-0 tabular-nums">{value}</span>
    </div>
  );
}

function WizardMaterialSheet({
  initialItem,
  busy,
  onClose,
  onSave,
}: {
  initialItem: QworxInventoryItem | null;
  busy: boolean;
  onClose: () => void;
  onSave: (
    draft: WizardMaterialDraft,
    existingItem?: QworxInventoryItem,
  ) => Promise<{ success: boolean; item: QworxInventoryItem | null; error?: string }>;
}) {
  const [draft, setDraft] = useState<WizardMaterialDraft>(() => ({
    name: initialItem?.name ?? "",
    category: initialItem?.category ?? "wood",
    unit: initialItem?.unit ?? "board",
    quantity: Number(initialItem?.quantity ?? 0),
    minimumQuantity: Number(initialItem?.minimumQuantity ?? 0),
    packageQuantity: 1,
    packageTotal: 0,
  }));
  const [pendingItem, setPendingItem] = useState<QworxInventoryItem | null>(null);
  const [error, setError] = useState("");
  const [priceStep, setPriceStep] = useState(100);
  const existing = initialItem ?? pendingItem;
  const quantityStep = isMeterUnit(draft.unit) ? 0.5 : 1;
  const change = (key: keyof WizardMaterialDraft, value: string | number) =>
    setDraft((current) => ({ ...current, [key]: value }));
  const stepValue = (
    key: "quantity" | "minimumQuantity" | "packageQuantity" | "packageTotal",
    direction: -1 | 1,
    amount: number,
  ) => setDraft((current) => ({
    ...current,
    [key]: Math.max(0, Math.round((current[key] + direction * amount) * 100) / 100),
  }));

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    if (!draft.name.trim() || draft.packageQuantity <= 0) {
      setError("أدخل اسم المادة وتأكد من كمية العبوة.");
      return;
    }
    const result = await onSave(
      { ...draft, name: draft.name.trim() },
      existing ?? undefined,
    );
    if (result.item) setPendingItem(result.item);
    if (result.success) return;
    setError(result.error ?? "تعذرت الإضافة. راجع البيانات وحاول مرة أخرى.");
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex items-end bg-black/40 sm:items-center sm:justify-center sm:p-4"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="wizard-add-material-title"
        dir="rtl"
        data-testid="sheet-add-wizard-material"
        className="max-h-[92dvh] w-full overflow-y-auto rounded-t-3xl bg-[#fbfaf6] p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-2xl sm:max-w-md sm:rounded-3xl sm:p-5"
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h4 id="wizard-add-material-title" className="text-xl font-extrabold">
              {existing ? "سعر شراء المادة" : "زيد مادة للمخزون"}
            </h4>
            <p className="mt-1 text-sm text-[#748078]">
              {existing ? existing.name : "تظهر مباشرة في قائمة الاستهلاك"}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            data-testid="button-close-add-material-sheet"
            className="flex size-12 items-center justify-center rounded-xl border border-[#e2e3da]"
          >
            <X className="size-5" />
          </button>
        </div>
        <form onSubmit={submit} className="space-y-4">
          {!existing ? (
            <>
              <label className="block text-base font-bold">
                اسم المادة
                <input
                  autoFocus
                  value={draft.name}
                  onChange={(event) => change("name", event.target.value)}
                  maxLength={100}
                  placeholder="مثال: حطب ميتبلاكس"
                  data-testid="input-new-wizard-material-name"
                  className="mt-2 h-14 w-full rounded-xl border border-[#dce0d8] bg-white px-4 text-base"
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-sm font-bold">
                  النوع
                  <select
                    value={draft.category}
                    onChange={(event) => change("category", event.target.value)}
                    data-testid="select-new-wizard-material-category"
                    className="mt-2 h-12 w-full rounded-xl border border-[#dce0d8] bg-white px-2 text-base"
                  >
                    <option value="wood">خشب</option>
                    <option value="foam">إسفنج</option>
                    <option value="fabric">قماش</option>
                    <option value="accessories">لوازم وإكسسوارات</option>
                  </select>
                </label>
                <label className="block text-sm font-bold">
                  الوحدة
                  <select
                    value={draft.unit}
                    onChange={(event) => {
                      const nextUnit = event.target.value;
                      change("unit", nextUnit);
                    }}
                    data-testid="select-new-wizard-material-unit"
                    className="mt-2 h-12 w-full rounded-xl border border-[#dce0d8] bg-white px-2 text-base"
                  >
                    {inventoryUnits.map((unit) => (
                      <option key={unit.value} value={unit.value}>{unit.label}</option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="space-y-3 rounded-2xl bg-[#f1f3ed] p-3">
                <MaterialSheetCounter
                  label="الرصيد الأولي"
                  value={draft.quantity}
                  unit={unitLabel(draft.unit)}
                  step={quantityStep}
                  onAdjust={(direction) => stepValue("quantity", direction, quantityStep)}
                />
                <MaterialSheetCounter
                  label="حد التنبيه"
                  value={draft.minimumQuantity}
                  unit={unitLabel(draft.unit)}
                  step={quantityStep}
                  onAdjust={(direction) => stepValue("minimumQuantity", direction, quantityStep)}
                />
              </div>
            </>
          ) : null}

          <div className="space-y-3 rounded-2xl border border-[#e2e3da] p-3">
            <p className="text-sm font-extrabold">سعر الشراء المسجل</p>
            <MaterialSheetCounter
              label="عدد الوحدات في العبوة"
              value={draft.packageQuantity}
              unit={unitLabel(draft.unit)}
              step={1}
              onAdjust={(direction) => stepValue("packageQuantity", direction, 1)}
            />
            <div>
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="text-sm font-bold">سعر العبوة الكامل</span>
                <span className="text-sm font-extrabold">{money(draft.packageTotal)} دج</span>
              </div>
              <div className="flex items-center justify-center gap-2">
                {[1, 100, 1000].map((amount) => (
                  <button
                    key={amount}
                    type="button"
                    aria-pressed={priceStep === amount}
                    onClick={() => setPriceStep(amount)}
                    data-testid={`button-price-step-${amount}`}
                    className={`min-h-11 rounded-xl px-3 text-sm font-bold ${priceStep === amount ? "bg-[#dcebdd] text-[#315d40]" : "bg-[#f1f1eb] text-[#65716a]"}`}
                  >
                    ±{amount}
                  </button>
                ))}
              </div>
              <div className="mt-2 flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => stepValue("packageTotal", -1, priceStep)}
                  aria-label="إنقاص سعر العبوة"
                  data-testid="button-decrease-package-price"
                  className="flex size-12 items-center justify-center rounded-xl bg-[#f1f1eb]"
                >
                  <span className="text-2xl">−</span>
                </button>
                <span className="min-w-16 text-center text-lg font-extrabold tabular-nums">
                  {money(draft.packageTotal)}
                </span>
                <button
                  type="button"
                  onClick={() => stepValue("packageTotal", 1, priceStep)}
                  aria-label="زيادة سعر العبوة"
                  data-testid="button-increase-package-price"
                  className="flex size-12 items-center justify-center rounded-xl bg-[#e8f0e8] text-[#315d40]"
                >
                  <Plus className="size-6" />
                </button>
              </div>
              <p className="mt-2 text-center text-xs text-[#77817b]">
                {money(draft.packageTotal / Math.max(1, draft.packageQuantity))} دج لكل {unitLabel(draft.unit)}
              </p>
            </div>
          </div>
          {error ? <p role="alert" className="text-sm font-bold text-[#963d2e]">{error}</p> : null}
          <button
            type="submit"
            disabled={busy}
            data-testid="button-save-wizard-material"
            className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-[#17483d] text-base font-extrabold text-white disabled:opacity-60"
          >
            <Check className="size-5" /> حفظ المادة
          </button>
        </form>
      </section>
    </div>
  );
}

function MaterialSheetCounter({
  label,
  value,
  unit,
  step,
  onAdjust,
}: {
  label: string;
  value: number;
  unit: string;
  step: number;
  onAdjust: (direction: -1 | 1) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <div className="min-w-0">
        <p className="text-sm font-bold">{label}</p>
        <p className="text-xs text-[#77817b]">{unit} · زيادة {step}</p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          onClick={() => onAdjust(1)}
          aria-label={`زيادة ${label}`}
          data-testid={`button-increase-${label.replace(/\s+/g, "-")}`}
          className="flex size-12 items-center justify-center rounded-xl bg-[#e8f0e8] text-[#315d40]"
        >
          <Plus className="size-5" />
        </button>
        <span className="w-12 text-center text-base font-extrabold tabular-nums">{Number(value.toFixed(2))}</span>
        <button
          type="button"
          onClick={() => onAdjust(-1)}
          aria-label={`إنقاص ${label}`}
          data-testid={`button-decrease-${label.replace(/\s+/g, "-")}`}
          className="flex size-12 items-center justify-center rounded-xl bg-[#f1f1eb]"
        >
          <span className="text-2xl">−</span>
        </button>
      </div>
    </div>
  );
}

function ModelForm({
  model,
  costs,
  busy,
  onCancel,
  onSave,
}: {
  model: QworxWorkshopModel | null;
  costs: QworxWorkshopMaterialCost[];
  busy: boolean;
  onCancel: () => void;
  onSave: (data: Record<string, unknown>) => Promise<void>;
}) {
  const [error, setError] = useState("");
  const [components, setComponents] = useState(() => {
    if (model?.components?.length) return model.components;
    return [{
      id: "legacy-component",
      name: model ? "الصالون" : "",
      defaultQuantity: 1,
      length: model?.standardLengthCm ?? null,
      lengthUnit: "cm" as const,
      laborCost: numeric(model?.laborCost),
      materialUse: sofaMaterials
        .map(({ key, field, defaultUnit }) => {
          const quantity = numeric(model?.[field]);
          return quantity > 0
            ? { materialKey: key, quantity, unit: defaultUnit, scaleWithLength: defaultUnit === "meter" }
            : null;
        })
        .filter((entry): entry is NonNullable<typeof entry> => entry !== null),
    }];
  });
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name") ?? "").trim();
    const category = String(form.get("category") ?? "").trim();
    const sofaType = String(form.get("sofaType") ?? "").trim();
    if (!sofaType || !components.length) {
      setError("اختر نوع النموذج وأضف قطعة واحدة على الأقل.");
      return;
    }
    const cleanComponents = components.map((component) => ({
      ...component,
      name: component.name.trim(),
      materialUse: component.materialUse.filter((use) => use.quantity > 0),
    }));
    if (cleanComponents.some((component) =>
      !component.name ||
      !Number.isInteger(component.defaultQuantity) ||
      component.defaultQuantity < 1 ||
      !Number.isFinite(component.laborCost) ||
      component.laborCost < 0 ||
      (component.length !== null && (!Number.isFinite(component.length) || component.length <= 0)) ||
      component.materialUse.some((use) =>
        !Number.isFinite(use.quantity) ||
        use.quantity < 0 ||
        !costs.some((cost) => cost.materialKey === use.materialKey)
      )
    )) {
      setError("تحقق من أسماء القطع وكمياتها واستهلاك موادها وأجرة العمل.");
      return;
    }
    const materialItemQuantities = new Map<string, number>();
    for (const component of cleanComponents) {
      for (const use of component.materialUse) {
        const inventoryItemId = costs.find((cost) => cost.materialKey === use.materialKey)?.inventoryItemId;
        if (!inventoryItemId) continue;
        materialItemQuantities.set(
          inventoryItemId,
          (materialItemQuantities.get(inventoryItemId) ?? 0) +
            use.quantity * component.defaultQuantity,
        );
      }
    }
    setError("");
    await onSave({
      name,
      category,
      sofaType,
      standardLengthCm: null,
      standardWidthCm: null,
      seatCount: null,
      woodQuantity: 0,
      fabricQuantity: 0,
      foamQuantity: 0,
      glueQuantity: 0,
      agrafesQuantity: 0,
      laborCost: cleanComponents.reduce((sum, entry) => sum + entry.laborCost * entry.defaultQuantity, 0),
      components: cleanComponents,
      ...(materialItemQuantities.size
        ? {
            materialItems: [...materialItemQuantities.entries()].map(([materialId, quantity]) => ({
              materialId,
              quantity,
            })),
          }
        : {}),
    });
  };
  const input =
    "mt-1.5 h-11 w-full rounded-xl border border-[#dce0d8] bg-[#fffefa] px-3 text-sm text-[#27332e] outline-none focus:border-[#6f9381] focus:ring-2 focus:ring-[#6f9381]/15";
  const label = "block text-xs font-bold text-[#65716a]";

  return (
    <form
      onSubmit={submit}
      data-testid="form-workshop-model"
      className="mb-4 rounded-2xl border border-[#dce0d8] bg-[#fbfaf6] p-4 shadow-sm sm:p-5"
    >
      <div className="mb-4 flex items-center justify-between gap-3">
        <h3 className="font-extrabold">{model ? "تعديل النموذج" : "إضافة موديل وقطع الاستهلاك"}</h3>
        <button
          type="button"
          onClick={onCancel}
          data-testid="button-cancel-model"
          aria-label="إلغاء"
          className="rounded-lg p-2 text-[#748079] hover:bg-[#eeeee7]"
        >
          <X className="size-4" />
        </button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={label}>
          اسم النموذج
          <input name="name" maxLength={100} defaultValue={model?.name ?? ""} placeholder="مثال: فيرونا" className={input} data-testid="input-model-name" />
        </label>
        <label className={label}>
          النوع الأساسي / التركيبة
          <input
            name="sofaType"
            list="workshop-model-types"
            required
            maxLength={80}
            defaultValue={
              model?.sofaType === "other"
                ? model.typeLabel || model.category || "نوع آخر"
                : sofaTypes.find((type) => type.value === (model?.type || model?.sofaType))?.label ??
                  model?.sofaType ??
                  "7 مقاعد"
            }
            placeholder="مثال: زاوية L أو 7 مقاعد"
            className={input}
            data-testid="input-model-type"
          />
          <datalist id="workshop-model-types">{sofaTypes.map((type) => <option key={type.value} value={type.value}>{type.label}</option>)}</datalist>
        </label>
        <label className={`${label} sm:col-span-2`}>
          التصنيف (اختياري)
          <input name="category" maxLength={80} defaultValue={model?.category ?? ""} placeholder="مثال: صالون منزلي، غرفة جلوس" className={input} />
        </label>
      </div>
      <section className="mt-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-sm font-extrabold">القطع ومكوّناتها</h4>
            <p className="mt-1 text-[11px] text-[#77817b]">أضف 1p أو 2p أو 3p أو فرماجة، وحدد استهلاك كل قطعة.</p>
          </div>
          <button type="button" onClick={() => setComponents((current) => [...current, {
            id: crypto.randomUUID(), name: "", defaultQuantity: 1, length: null, lengthUnit: "cm", laborCost: 0, materialUse: [],
          }])} className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[#cad8ce] px-3 text-xs font-bold text-[#315d48]">
            <Plus className="size-4" /> إضافة قطعة
          </button>
        </div>
        <div className="space-y-3">
          {components.map((component, index) => (
            <section key={component.id} className="rounded-xl border border-[#e2e3da] bg-[#f8f7f1] p-3">
              <div className="grid gap-2 sm:grid-cols-[1.2fr_.7fr_.7fr_.8fr_.9fr_auto] sm:items-end">
                <label className={label}>اسم القطعة
                  <input value={component.name} onChange={(event) => setComponents((current) => current.map((entry) => entry.id === component.id ? { ...entry, name: event.target.value } : entry))} placeholder="مثال: 3p أو فرماجة" className={input} />
                </label>
                <label className={label}>العدد القياسي
                  <WesternNumericInput min="1" step="1" value={component.defaultQuantity} onChange={(event) => setComponents((current) => current.map((entry) => entry.id === component.id ? { ...entry, defaultQuantity: Number(event.target.value) } : entry))} className={input} />
                </label>
                <label className={label}>الطول
                  <WesternNumericInput min="0" step="0.1" value={component.length ?? ""} onChange={(event) => setComponents((current) => current.map((entry) => entry.id === component.id ? { ...entry, length: event.target.value === "" ? null : Number(event.target.value) } : entry))} placeholder="اختياري" className={input} />
                </label>
                <label className={label}>وحدة الطول
                  <select value={component.lengthUnit} onChange={(event) => setComponents((current) => current.map((entry) => entry.id === component.id ? { ...entry, lengthUnit: event.target.value as "cm" | "meter" } : entry))} className={input}>
                    <option value="cm">سنتيمتر</option><option value="meter">متر</option>
                  </select>
                </label>
                <label className={label}>أجرة القطعة (دج)
                  <WesternNumericInput min="0" step="0.01" value={component.laborCost} onChange={(event) => setComponents((current) => current.map((entry) => entry.id === component.id ? { ...entry, laborCost: Number(event.target.value) } : entry))} className={input} />
                </label>
                <button type="button" disabled={components.length === 1} onClick={() => setComponents((current) => current.filter((entry) => entry.id !== component.id))} aria-label={`حذف القطعة ${index + 1}`} className="mb-1 rounded-lg p-2 text-[#985744] disabled:opacity-30">
                  <Trash2 className="size-4" />
                </button>
              </div>
              {costs.length ? (
                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
                  {costs.map((cost) => {
                    const use = component.materialUse.find((entry) => entry.materialKey === cost.materialKey);
                    const scalesWithLength = use?.scaleWithLength ?? ["meter", "centimeter", "m", "cm"].includes(cost.unit);
                    return <label key={cost.materialKey} className={label}>
                      {cost.label || cost.materialKey} · {unitLabel(cost.unit)}
                      <WesternNumericInput min="0" step="0.001" value={use?.quantity ?? ""} onChange={(event) => setComponents((current) => current.map((entry) => {
                        if (entry.id !== component.id) return entry;
                        const remaining = entry.materialUse.filter((item) => item.materialKey !== cost.materialKey);
                        return { ...entry, materialUse: event.target.value === "" ? remaining : [...remaining, { materialKey: cost.materialKey, quantity: Number(event.target.value), unit: cost.unit, scaleWithLength: scalesWithLength }] };
                      }))} placeholder="0" className={input} />
                      <span className="mt-1 flex items-center gap-1.5 text-[10px] font-medium">
                        <input type="checkbox" checked={scalesWithLength} onChange={(event) => setComponents((current) => current.map((entry) => {
                          if (entry.id !== component.id) return entry;
                          const existing = entry.materialUse.find((item) => item.materialKey === cost.materialKey);
                          const remaining = entry.materialUse.filter((item) => item.materialKey !== cost.materialKey);
                          return { ...entry, materialUse: [...remaining, { materialKey: cost.materialKey, quantity: existing?.quantity ?? 0, unit: cost.unit, scaleWithLength: event.target.checked }] };
                        }))} />
                        يتغير مع طول القطعة
                      </span>
                    </label>;
                  })}
                </div>
              ) : <p className="mt-3 rounded-lg bg-[#f7eadf] px-3 py-2 text-xs text-[#8c5038]">أضف المواد وأسعار وحداتها أولاً لتسجيل استهلاك هذه القطعة.</p>}
            </section>
          ))}
        </div>
      </section>
      {error && (
        <p role="alert" className="mt-3 text-sm font-semibold text-[#963d2e]">
          {error}
        </p>
      )}
      <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button
          type="button"
          onClick={onCancel}
          data-testid="button-cancel-model-form"
          className="min-h-11 rounded-xl border border-[#dce0d8] px-4 text-sm font-bold text-[#66736d]"
        >
          إلغاء
        </button>
        <button
          type="submit"
          disabled={busy}
          aria-busy={busy}
          data-testid="button-save-model"
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#17483d] px-5 text-sm font-bold text-[#f8f6ef] disabled:opacity-60"
        >
          {busy ? (
            <>
              <RefreshCw className="size-4 animate-spin" /> جارٍ الحفظ…
            </>
          ) : (
            <>
              <Check className="size-4" /> حفظ النموذج
            </>
          )}
        </button>
      </div>
    </form>
  );
}

function ModelCard({
  model,
  costs,
  busy,
  onEdit,
  onDelete,
}: {
  model: QworxWorkshopModel;
  costs: QworxWorkshopMaterialCost[];
  busy: boolean;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const legacyTypeMap: Record<string, string> = {
    "7-seat": "seven_seats",
    "6-seat": "six_seats",
    L: "corner_l",
    U: "corner_u",
  };
  const savedType = model.type || legacyTypeMap[model.sofaType] || model.sofaType;
  const type = savedType === "other"
    ? model.typeLabel || model.category || "نوع آخر"
    : sofaTypes.find((entry) => entry.value === savedType)?.label ?? savedType;
  const displayName = model.name || "بلا اسم";
  const components = model.components ?? [];
  const componentUse = components.flatMap((component) =>
    component.materialUse.map((use) => ({ ...use, quantity: use.quantity * component.defaultQuantity })),
  );
  const materialTotal = components.length
    ? componentUse.reduce((sum, use) => {
        const cost = costs.find((row) => row.materialKey === use.materialKey);
        const quantity = convertMaterialQuantity(use.quantity, use.unit, cost?.unit ?? use.unit);
        return sum + (quantity === null ? 0 : quantity * numeric(cost?.unitCost));
      }, 0)
    : modelFields.reduce((sum, field) => {
        const cost = costs.find((row) => row.materialKey === field.material);
        const sourceUnit = sofaMaterials.find((material) => material.key === field.material)?.defaultUnit ?? cost?.unit ?? "";
        const converted = convertMaterialQuantity(numeric(model[field.key]), sourceUnit, cost?.unit ?? sourceUnit);
        return sum + (converted === null ? 0 : converted * numeric(cost?.unitCost));
      }, 0);
  const hasMissingPrices = components.length
    ? componentUse.some((use) => !costs.some((row) => row.materialKey === use.materialKey))
    : modelFields.some((field) => !costs.some((row) => row.materialKey === field.material));
  const laborTotal = components.length
    ? components.reduce((sum, component) => sum + component.laborCost * component.defaultQuantity, 0)
    : numeric(model.laborCost);
  return (
    <article
      data-testid={`card-model-${model.id}`}
      className="rounded-2xl border border-[#e2e3da] bg-[#fbfaf6] p-4 sm:p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[#e8eee7] text-[#41634f]">
            <Sofa className="size-5" />
          </span>
          <div className="min-w-0">
            <h3 className="truncate font-extrabold">{displayName}</h3>
            <p className="mt-1 text-xs text-[#77817b]">
              {type}{model.category && savedType !== "other" ? ` · ${model.category}` : ""}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 gap-1">
          <button
            type="button"
            onClick={onEdit}
            disabled={busy}
            data-testid={`button-edit-model-${model.id}`}
            aria-label={`تعديل ${displayName}`}
            className="rounded-lg p-2 text-[#536b5a] hover:bg-[#edf1e9] disabled:opacity-50"
          >
            <Pencil className="size-4" />
          </button>
          <button
            type="button"
            onClick={onDelete}
            disabled={busy}
            data-testid={`button-delete-model-${model.id}`}
            aria-label={`حذف ${displayName}`}
            className="rounded-lg p-2 text-[#985744] hover:bg-[#f8eae4] disabled:opacity-50"
          >
            <Trash2 className="size-4" />
          </button>
        </div>
      </div>
      <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-[#f2f1eb] p-3 text-xs">
        <Metric label="القطع" value={components.length ? components.map((component) => component.name).join("، ") : `${model.seatCount ?? "—"} مقاعد`} />
        <Metric
          label={hasMissingPrices ? "المواد · تكلفة جزئية" : "تكلفة المواد"}
          value={`${money(materialTotal)} دج${hasMissingPrices ? " · مؤقتة" : ""}`}
        />
        <Metric label="العمل" value={`${money(laborTotal)} دج`} />
      </div>
      {components.length ? (
        <div className="mt-3 space-y-1 text-[11px] text-[#69756e]">
          {components.map((component) => (
            <p key={component.id}>
              {component.name} × {component.defaultQuantity}
              {component.length !== null ? ` · ${component.length} ${component.lengthUnit === "cm" ? "سم" : "م"}` : ""}
              {component.materialUse.length ? ` · ${component.materialUse.length} مواد` : ""}
            </p>
          ))}
        </div>
      ) : (
        <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-[#69756e]">
          {modelFields.map((field) => (
            <span key={field.key}>
              {field.label}:{" "}
              <strong className="tabular-nums text-[#35463e]">
                {model[field.key]}{" "}
                {unitLabel(
                  costs.find((row) => row.materialKey === field.material)?.unit ??
                    materials.find((entry) => entry.key === field.material)!.unit,
                )}
              </strong>
            </span>
          ))}
        </div>
      )}
    </article>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <span className="block text-[10px] text-[#7c857e]">{label}</span>
      <strong className="mt-1 block truncate text-xs tabular-nums text-[#35463e]">{value}</strong>
    </div>
  );
}

function MaterialCostRow({
  material,
  row,
  inventory,
  busy,
  onSave,
  isLast,
}: {
  material: { key: string; label: string; unit: Unit };
  row: QworxWorkshopMaterialCost | undefined;
  inventory: QworxInventoryItem[];
  busy: boolean;
  onSave: (event: FormEvent<HTMLFormElement>) => void;
  isLast: boolean;
}) {
  const [unit, setUnit] = useState<Unit>(row?.unit ?? material.unit);
  const [packageQuantity, setPackageQuantity] = useState("1");
  const [packageTotal, setPackageTotal] = useState(row?.unitCost ?? "0");
  const matching = inventory.filter((item) => item.unit === unit);
  const linked = matching.some((item) => item.id === row?.inventoryItemId)
    ? (row?.inventoryItemId ?? "")
    : "";
  return (
    <form
      onSubmit={onSave}
      data-testid={`form-material-cost-${material.key}`}
      className={`grid gap-3 p-4 sm:grid-cols-[1fr_1.2fr_1fr_1.2fr_auto] sm:items-end sm:px-5 ${isLast ? "" : "border-b border-[#ecebe4]"}`}
    >
      <div className="flex items-center gap-3 sm:pb-2">
        <span className="flex size-9 items-center justify-center rounded-lg bg-[#eee9dc] text-[#76643b]">
          <Boxes className="size-4" />
        </span>
        <div>
          <p className="text-sm font-extrabold">{material.label}</p>
          <p className="text-[11px] text-[#77817b]">
            {formatUnitCost(Number(packageTotal) / Math.max(0.001, Number(packageQuantity)))} دج / {unitLabel(unit)}
          </p>
        </div>
      </div>
      <label className="block text-[11px] font-bold text-[#65716a]">
        عدد الوحدات في العبوة
        <WesternNumericInput
          name="packageQuantity"
          type="number"
          min="0.001"
          step="0.001"
          required
          value={packageQuantity}
          onChange={(event) => setPackageQuantity(event.target.value)}
          placeholder="مثال: 40"
          inputMode="decimal"
          data-testid={`input-package-quantity-${material.key}`}
          className="mt-1 h-11 w-full rounded-xl border border-[#dce0d8] bg-[#fffefa] px-3 text-sm tabular-nums outline-none focus:border-[#6f9381] focus:ring-2 focus:ring-[#6f9381]/15"
        />
      </label>
      <label className="block text-[11px] font-bold text-[#65716a]">
        سعر العبوة كاملة (دج)
        <WesternNumericInput
          name="packageTotal"
          type="number"
          min="0"
          step="0.01"
          required
          value={packageTotal}
          onChange={(event) => setPackageTotal(event.target.value)}
          placeholder="مثال: 5000"
          inputMode="decimal"
          data-testid={`input-cost-${material.key}`}
          className="mt-1 h-11 w-full rounded-xl border border-[#dce0d8] bg-[#fffefa] px-3 text-sm tabular-nums outline-none focus:border-[#6f9381] focus:ring-2 focus:ring-[#6f9381]/15"
        />
      </label>
      <div className="grid grid-cols-2 gap-2">
        <label className="block text-[11px] font-bold text-[#65716a]">
          الوحدة
          <input
            name="unit"
            list="workshop-material-units"
            required
            maxLength={24}
            value={unit}
            onChange={(event) => {
              const next = event.target.value as Unit;
              const converted = convertUnitPrice(
                Number(packageTotal) / Math.max(0.001, Number(packageQuantity)),
                unit,
                next,
              );
              if (converted !== null) {
                setPackageTotal(String(converted * Math.max(0.001, Number(packageQuantity))));
              }
              setUnit(next);
            }}
            data-testid={`select-unit-${material.key}`}
            className="mt-1 h-11 w-full rounded-xl border border-[#dce0d8] bg-[#fffefa] px-2 text-xs outline-none focus:border-[#6f9381]"
          />
        </label>
        <label className="block text-[11px] font-bold text-[#65716a]">
          مطابقة المخزون
          <select
            name="inventoryItemId"
            defaultValue={linked}
            data-testid={`select-inventory-${material.key}`}
            className="mt-1 h-11 w-full min-w-0 rounded-xl border border-[#dce0d8] bg-[#fffefa] px-2 text-xs outline-none focus:border-[#6f9381]"
          >
            <option value="">بدون ربط</option>
            {matching.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <button
        type="submit"
        disabled={busy}
        data-testid={`button-save-cost-${material.key}`}
        className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#e8efe8] px-4 text-xs font-bold text-[#315d48] hover:bg-[#dfe9df] disabled:opacity-60"
      >
        <Check className="size-4" />
        <span className="sm:hidden">حفظ التكلفة</span>
        <span className="hidden sm:inline">حفظ</span>
      </button>
    </form>
  );
}

function formatUnitCost(value: number) {
  return new Intl.NumberFormat("fr-DZ", { maximumFractionDigits: 4 }).format(
    Number.isFinite(value) ? value : 0,
  );
}

function Notice({
  notice,
  onClose,
}: {
  notice: { kind: "success" | "error"; text: string };
  onClose: () => void;
}) {
  return (
    <div
      role={notice.kind === "error" ? "alert" : "status"}
      data-testid={`status-model-${notice.kind}`}
      className={`mt-5 flex items-center justify-between gap-3 rounded-xl px-4 py-3 text-sm font-semibold ${notice.kind === "error" ? "bg-[#f9e6e1] text-[#963d2e]" : "bg-[#e2eee6] text-[#315f49]"}`}
    >
      <span>{notice.text}</span>
      <button
        type="button"
        onClick={onClose}
        data-testid="button-close-model-notice"
        aria-label="إغلاق التنبيه"
        className="rounded p-1"
      >
        <X className="size-4" />
      </button>
    </div>
  );
}

function LoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="rounded-2xl border border-[#ead5cd] bg-[#fbf2ed] p-6 text-center">
      <p className="font-bold text-[#823f31]">تعذر تحميل بيانات النماذج</p>
      <p className="mt-1 text-sm text-[#785d55]">تحقق من الاتصال ثم أعد المحاولة.</p>
      <button
        type="button"
        onClick={onRetry}
        data-testid="button-retry-models"
        className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#17483d] px-4 py-2 text-sm font-bold text-white"
      >
        <RefreshCw className="size-4" /> إعادة المحاولة
      </button>
    </div>
  );
}

function EmptyModels({ onCreate }: { onCreate: () => void }) {
  return (
    <div className="grid justify-items-center rounded-2xl border border-dashed border-[#cfd6cd] bg-[#f8f7f1] px-5 py-10 text-center">
      <span className="flex size-12 items-center justify-center rounded-2xl bg-[#e9ede5] text-[#4e6a59]">
        <Sofa className="size-5" />
      </span>
      <h3 className="mt-4 font-extrabold">ابدأ بأول نموذج قياسي</h3>
      <p className="mt-1 max-w-sm text-sm leading-6 text-[#77817b]">
        اختر نوع الصالون وسجّل المواد التي يستهلكها، ثم استخدمه في حاسبة التكلفة.
      </p>
      <button
        type="button"
        onClick={onCreate}
        data-testid="button-create-first-model"
        className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#17483d] px-4 text-sm font-bold text-white"
      >
        <Plus className="size-4" /> إضافة أول نموذج
      </button>
      <Link
        to="/management"
        data-testid="link-skip-model-setup"
        className="mt-3 rounded-lg px-3 py-2 text-xs font-bold text-[#77817b] underline underline-offset-4"
      >
        إكمال الإعداد لاحقاً
      </Link>
    </div>
  );
}
