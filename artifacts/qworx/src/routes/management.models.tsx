import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Boxes,
  Check,
  CircleDollarSign,
  Pencil,
  Plus,
  RefreshCw,
  Sofa,
  Trash2,
  X,
} from "lucide-react";
import { useState, type FormEvent } from "react";
import type { QworxActionAction } from "@workspace/api-client-react";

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
const sofaTypes: Array<{ value: ModelType; label: string }> = [
  { value: "7-seat", label: "7 مقاعد" },
  { value: "6-seat", label: "6 مقاعد" },
  { value: "L", label: "زاوية L" },
  { value: "U", label: "زاوية U" },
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
    if (!window.confirm(`حذف نموذج «${model.name}»؟ لا يمكن التراجع عن هذا الإجراء.`)) return;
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
          {(creating || editing) && (
            <ModelForm
              key={editing?.id ?? "new"}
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
                  { ...(editing ? { modelId: editing.id } : {}), ...data },
                  editing ? "تم تحديث النموذج." : "تم حفظ النموذج.",
                );
                if (success) {
                  setCreating(false);
                  setEditing(null);
                }
              }}
            />
          )}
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
              <input name="newMaterialPackageQuantity" type="number" min="0.001" step="0.001" required defaultValue="1" className="mt-1.5 h-11 w-full rounded-xl border border-[#dce0d8] bg-[#fffefa] px-3 text-sm" />
            </label>
            <label className="block text-xs font-bold text-[#65716a]">
              سعر العبوة الإجمالي (دج)
              <input name="newMaterialPackageTotal" type="number" min="0" step="0.01" required defaultValue="0" className="mt-1.5 h-11 w-full rounded-xl border border-[#dce0d8] bg-[#fffefa] px-3 text-sm" />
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
      name: "",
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
    if (!name || !sofaType || !components.length) {
      setError("أدخل اسم النموذج وتصنيفه وأضف قطعة واحدة على الأقل.");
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
          <input name="name" required maxLength={100} defaultValue={model?.name ?? ""} placeholder="مثال: فيرونا" className={input} data-testid="input-model-name" />
        </label>
        <label className={label}>
          النوع الأساسي / التركيبة
          <input name="sofaType" list="workshop-model-types" required maxLength={80} defaultValue={model?.sofaType ?? "7 مقاعد"} placeholder="مثال: زاوية L أو 7 مقاعد" className={input} data-testid="input-model-type" />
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
                  <input type="number" min="1" step="1" value={component.defaultQuantity} onChange={(event) => setComponents((current) => current.map((entry) => entry.id === component.id ? { ...entry, defaultQuantity: Number(event.target.value) } : entry))} className={input} />
                </label>
                <label className={label}>الطول
                  <input type="number" min="0" step="0.1" value={component.length ?? ""} onChange={(event) => setComponents((current) => current.map((entry) => entry.id === component.id ? { ...entry, length: event.target.value === "" ? null : Number(event.target.value) } : entry))} placeholder="اختياري" className={input} />
                </label>
                <label className={label}>وحدة الطول
                  <select value={component.lengthUnit} onChange={(event) => setComponents((current) => current.map((entry) => entry.id === component.id ? { ...entry, lengthUnit: event.target.value as "cm" | "meter" } : entry))} className={input}>
                    <option value="cm">سنتيمتر</option><option value="meter">متر</option>
                  </select>
                </label>
                <label className={label}>أجرة القطعة (دج)
                  <input type="number" min="0" step="0.01" value={component.laborCost} onChange={(event) => setComponents((current) => current.map((entry) => entry.id === component.id ? { ...entry, laborCost: Number(event.target.value) } : entry))} className={input} />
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
                      <input type="number" min="0" step="0.001" value={use?.quantity ?? ""} onChange={(event) => setComponents((current) => current.map((entry) => {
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
  const type = sofaTypes.find((entry) => entry.value === model.sofaType)?.label ?? model.sofaType;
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
            <h3 className="truncate font-extrabold">{model.name}</h3>
            <p className="mt-1 text-xs text-[#77817b]">
              {type}{model.category ? ` · ${model.category}` : ""}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 gap-1">
          <button
            type="button"
            onClick={onEdit}
            disabled={busy}
            data-testid={`button-edit-model-${model.id}`}
            aria-label={`تعديل ${model.name}`}
            className="rounded-lg p-2 text-[#536b5a] hover:bg-[#edf1e9] disabled:opacity-50"
          >
            <Pencil className="size-4" />
          </button>
          <button
            type="button"
            onClick={onDelete}
            disabled={busy}
            data-testid={`button-delete-model-${model.id}`}
            aria-label={`حذف ${model.name}`}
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
        <input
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
        <input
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
        أدخل المقاس واستهلاك المواد كما تنفذه ورشتك، ثم استخدمه لتسعير الطلبات.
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
