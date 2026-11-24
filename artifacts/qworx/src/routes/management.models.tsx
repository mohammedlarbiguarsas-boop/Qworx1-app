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
import { sofaMaterials, type SofaMaterialKey } from "@/lib/sofa-calculator";

export const Route = createFileRoute("/management/models")({ component: WorkshopModels });

type MaterialKey = SofaMaterialKey;
type Unit = QworxWorkshopMaterialCost["unit"];
type ModelType = QworxWorkshopModel["sofaType"];

const materials: Array<{ key: MaterialKey; label: string; unit: Unit }> = sofaMaterials.map(
  ({ key, label, defaultUnit }) => ({ key, label, unit: defaultUnit }),
);
const units: Array<{ value: Unit; label: string }> = [
  { value: "meter", label: "متر" },
  { value: "board", label: "لوح" },
  { value: "box", label: "علبة" },
  { value: "piece", label: "قطعة" },
  { value: "kg", label: "كغ" },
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
    if (linkedItem && linkedItem.unit !== unit) {
      setNotice({ kind: "error", text: "وحدة مادة المخزون لا تطابق وحدة التكلفة المختارة." });
      return;
    }
    await run(
      "saveWorkshopMaterialCost",
      {
        materialKey,
        unit,
        unitCost: Number(form.get("unitCost")),
        inventoryItemId: linkedId || null,
      },
      "تم تحديث تكلفة المادة.",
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
              {materials.map((material, index) => {
                const row = costs.find((cost) => cost.materialKey === material.key);
                return (
                  <MaterialCostRow
                    key={material.key}
                    material={material}
                    row={row}
                    inventory={inventory}
                    busy={busy}
                    onSave={(event) => void saveMaterial(event, material.key)}
                    isLast={index === materials.length - 1}
                  />
                );
              })}
            </div>
          )}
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
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name") ?? "").trim();
    if (!name) {
      setError("أدخل اسم النموذج.");
      return;
    }
    const values = Object.fromEntries(form.entries());
    const positive = ["standardLengthCm", "standardWidthCm", "seatCount"];
    const nonnegative = [
      "woodQuantity",
      "fabricQuantity",
      "foamQuantity",
      "glueQuantity",
      "agrafesQuantity",
      "laborCost",
    ];
    const data: Record<string, unknown> = {
      name,
      sofaType: String(values["sofaType"]),
    };
    for (const key of [...positive, ...nonnegative]) data[key] = Number(values[key]);
    if (
      positive.some((key) => !Number.isFinite(Number(values[key])) || Number(values[key]) <= 0) ||
      nonnegative.some((key) => !Number.isFinite(Number(values[key])) || Number(values[key]) < 0)
    ) {
      setError("أدخل أبعاداً ومقاعد أكبر من صفر، واستهلاكاً وتكلفة لا تقل عن صفر.");
      return;
    }
    setError("");
    await onSave(data);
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
        <h3 className="font-extrabold">{model ? "تعديل النموذج" : "إضافة نموذج قياسي"}</h3>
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
      <div className="grid gap-3 sm:grid-cols-3">
        <label className={`${label} sm:col-span-2`}>
          اسم النموذج
          <input
            name="name"
            required
            maxLength={100}
            defaultValue={model?.name ?? ""}
            placeholder="مثال: صالون الربيع"
            className={input}
            data-testid="input-model-name"
          />
        </label>
        <label className={label}>
          نوع المنتج أو التركيبة
          <input
            name="sofaType"
            list="workshop-model-types"
            required
            maxLength={40}
            defaultValue={model?.sofaType ?? "7-seat"}
            placeholder="مثال: طاولة و6 كراسي"
            className={input}
            data-testid="input-model-type"
          />
          <datalist id="workshop-model-types">
              {sofaTypes.map((type) => (
                <option key={type.value} value={type.value}>{type.label}</option>
              ))}
          </datalist>
        </label>
        <label className={label}>
          الطول القياسي (سم)
          <input
            name="standardLengthCm"
            type="number"
            min="50"
            step="1"
            required
            defaultValue={model?.standardLengthCm ?? ""}
            className={input}
            data-testid="input-model-length"
          />
        </label>
        <label className={label}>
          العرض القياسي (سم)
          <input
            name="standardWidthCm"
            type="number"
            min="30"
            step="1"
            required
            defaultValue={model?.standardWidthCm ?? ""}
            className={input}
            data-testid="input-model-width"
          />
        </label>
        <label className={label}>
          عدد المقاعد
          <input
            name="seatCount"
            type="number"
            min="1"
            step="1"
            required
            defaultValue={model?.seatCount ?? ""}
            className={input}
            data-testid="input-model-seats"
          />
        </label>
        <div className="sm:col-span-3">
          <p className="mb-2 text-xs font-bold text-[#65716a]">استهلاك النموذج القياسي</p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            {modelFields.map((field) => (
              <label key={field.key} className={label}>
                {field.label} (
                {unitLabel(
                  costs.find((cost) => cost.materialKey === field.material)?.unit ??
                    materials.find((m) => m.key === field.material)!.unit,
                )}
                )
                <input
                  name={field.key}
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  defaultValue={model?.[field.key] ?? "0"}
                  className={input}
                  data-testid={`input-model-${field.material}-quantity`}
                />
              </label>
            ))}
          </div>
        </div>
        <label className={`${label} sm:col-span-3`}>
          أجرة العمل للنموذج القياسي (دج)
          <input
            name="laborCost"
            type="number"
            min="0"
            step="0.01"
            required
            defaultValue={model?.laborCost ?? "0"}
            className={input}
            data-testid="input-model-labor-cost"
          />
        </label>
      </div>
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
  const unitCount = /seat|مقاعد/.test(model.sofaType) ? `${model.seatCount} مقاعد` : `${model.seatCount} وحدة معيارية`;
  const materialTotal = modelFields.reduce((sum, field) => {
    const cost = costs.find((row) => row.materialKey === field.material);
    return sum + numeric(model[field.key]) * numeric(cost?.unitCost);
  }, 0);
  const hasMissingPrices = modelFields.some(
    (field) => !costs.some((row) => row.materialKey === field.material),
  );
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
              {type} · {unitCount}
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
        <Metric label="المقاس" value={`${model.standardLengthCm} × ${model.standardWidthCm} سم`} />
        <Metric
          label={hasMissingPrices ? "المواد · تكلفة جزئية" : "تكلفة المواد"}
          value={`${money(materialTotal)} دج${hasMissingPrices ? " · مؤقتة" : ""}`}
        />
        <Metric label="العمل" value={`${money(model.laborCost)} دج`} />
      </div>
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
  material: (typeof materials)[number];
  row: QworxWorkshopMaterialCost | undefined;
  inventory: QworxInventoryItem[];
  busy: boolean;
  onSave: (event: FormEvent<HTMLFormElement>) => void;
  isLast: boolean;
}) {
  const [unit, setUnit] = useState<Unit>(row?.unit ?? material.unit);
  const matching = inventory.filter((item) => item.unit === unit);
  const linked = matching.some((item) => item.id === row?.inventoryItemId)
    ? (row?.inventoryItemId ?? "")
    : "";
  const previousUnit = row?.unit ?? material.unit;
  const unitChanged = unit !== previousUnit;
  return (
    <form
      onSubmit={onSave}
      data-testid={`form-material-cost-${material.key}`}
      className={`grid gap-3 p-4 sm:grid-cols-[1fr_1fr_1.2fr_auto] sm:items-end sm:px-5 ${isLast ? "" : "border-b border-[#ecebe4]"}`}
    >
      <div className="flex items-center gap-3 sm:pb-2">
        <span className="flex size-9 items-center justify-center rounded-lg bg-[#eee9dc] text-[#76643b]">
          <Boxes className="size-4" />
        </span>
        <div>
          <p className="text-sm font-extrabold">{material.label}</p>
          <p className="text-[11px] text-[#77817b]">تكلفة كل {unitLabel(unit)}</p>
        </div>
      </div>
      <label className="block text-[11px] font-bold text-[#65716a]">
        سعر الوحدة (دج)
        <input
          name="unitCost"
          type="number"
          min="0"
          step="0.01"
          required
          defaultValue={row?.unitCost ?? ""}
          placeholder="0.00"
          inputMode="decimal"
          data-testid={`input-cost-${material.key}`}
          className="mt-1 h-11 w-full rounded-xl border border-[#dce0d8] bg-[#fffefa] px-3 text-sm tabular-nums outline-none focus:border-[#6f9381] focus:ring-2 focus:ring-[#6f9381]/15"
        />
      </label>
      <div className="grid grid-cols-2 gap-2">
        <label className="block text-[11px] font-bold text-[#65716a]">
          الوحدة
          <select
            name="unit"
            value={unit}
            onChange={(event) => setUnit(event.target.value as Unit)}
            data-testid={`select-unit-${material.key}`}
            className="mt-1 h-11 w-full rounded-xl border border-[#dce0d8] bg-[#fffefa] px-2 text-xs outline-none focus:border-[#6f9381]"
          >
            {units.map((entry) => (
              <option key={entry.value} value={entry.value}>
                {entry.label}
              </option>
            ))}
          </select>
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
      {unitChanged && (
        <p
          role="status"
          data-testid={`warning-unit-changed-${material.key}`}
          className="flex items-start gap-1.5 rounded-lg bg-[#f7eadf] px-3 py-2 text-[10px] leading-4 text-[#8c5038] sm:col-span-4"
        >
          تغيّرت الوحدة من {unitLabel(previousUnit)} إلى {unitLabel(unit)}. كميات النماذج المحفوظة
          لن تتحول تلقائياً؛ راجع استهلاك {material.label} في كل نموذج بعد الحفظ.
        </p>
      )}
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
