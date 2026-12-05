import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowDown, ArrowRight, ArrowUp, Plus, Save, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { WesternNumericInput } from "@/components/WesternNumericInput";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/lib/i18n";
import { useQworxState, type QworxStagePrice, type QworxWorkshopStage } from "@/lib/qworx";

export const Route = createFileRoute("/management/work-settings")({
  component: WorkshopWorkSettings,
});

const modes = [
  { value: "market", label: "سوق العمل: العامل يحجز" },
  { value: "assigned", label: "إسناد: صاحب الورشة يعيّن العامل" },
  { value: "self_report", label: "تصريح العامل بالإنجاز" },
  { value: "owner_record", label: "تسجيل الإنجاز بواسطة المالك" },
] as const;
const payrollDays = ["الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
const pricingBases = [
  { value: "unit", label: "لكل قطعة" },
  { value: "order", label: "للطلبية" },
  { value: "manual", label: "سعر يدوي عند إنشاء العمل" },
] as const;

const upholsteryPreset: QworxWorkshopStage[] = [
  { key: "carcass", label: "الهيكل", position: 0, active: true, workMode: "market" },
  { key: "padding", label: "التبناج", position: 1, active: true, workMode: "market" },
  { key: "upholstery", label: "التنجيد", position: 2, active: true, workMode: "market" },
  { key: "assembly", label: "التركيب", position: 3, active: true, workMode: "market" },
];
const sewingPreset: QworxWorkshopStage[] = [
  { key: "cutting", label: "التفصيل", position: 0, active: true, workMode: "market" },
  { key: "padding", label: "التبناج", position: 1, active: true, workMode: "market" },
  { key: "sewing", label: "الخياطة", position: 2, active: true, workMode: "market" },
];

function WorkshopWorkSettings() {
  const { dir } = useI18n();
  const { state, action } = useQworxState();
  const saved = state?.workshopSettings?.find((item) => item.workshopId === state?.workshop?.id);
  const [stages, setStages] = useState<QworxWorkshopStage[]>([]);
  const [payrollPeriod, setPayrollPeriod] = useState<"weekly" | "biweekly" | "monthly">("weekly");
  const [payrollStartDay, setPayrollStartDay] = useState(6);
  const [hasSewingDepartment, setHasSewingDepartment] = useState(false);
  const [defaultSewingPartnerId, setDefaultSewingPartnerId] = useState("");
  const [stagePrices, setStagePrices] = useState<
    Record<string, { basis: "unit" | "order" | "manual"; priceDzd: string }>
  >({});
  const [modelId, setModelId] = useState("");
  const [modelStage, setModelStage] = useState("");
  const [modelBasis, setModelBasis] = useState<"unit" | "order" | "manual">("unit");
  const [modelPrice, setModelPrice] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (!saved || dirty) return;
    setStages(saved.stages);
    setPayrollPeriod(saved.payrollPeriod);
    setPayrollStartDay(saved.payrollStartDay);
    setHasSewingDepartment(saved.hasSewingDepartment ?? false);
    setDefaultSewingPartnerId(saved.defaultSewingPartnerId ?? "");
  }, [saved, dirty]);

  const sortedStages = useMemo(
    () => [...stages].sort((left, right) => left.position - right.position),
    [stages],
  );
  const currentStagePrices = state?.workshopStagePrices ?? [];
  const modelPrices = state?.workshopModelStagePrices ?? [];
  const models =
    state?.profile?.role === "sewing" ? (state?.sewingModels ?? []) : (state?.workshopModels ?? []);
  const isSewingOwner = state?.profile?.role === "sewing";

  const applyStagePreset = (preset: QworxWorkshopStage[]) => {
    setStages(preset.map((stage) => ({ ...stage })));
    setDirty(true);
    setNotice("");
    setError("");
  };

  const updateStage = (key: string, patch: Partial<QworxWorkshopStage>) => {
    setDirty(true);
    setStages((previous) =>
      previous.map((stage) => (stage.key === key ? { ...stage, ...patch } : stage)),
    );
  };

  const addStage = () => {
    const key = `stage_${Date.now().toString(36)}`;
    setStages((previous) => [
      ...previous,
      {
        key,
        label: "",
        position: previous.length,
        active: true,
        workMode: "market",
      },
    ]);
    setDirty(true);
  };

  const removeStage = (key: string) => {
    setStages((previous) =>
      previous
        .filter((stage) => stage.key !== key)
        .map((stage, index) => ({ ...stage, position: index })),
    );
    setDirty(true);
  };

  const moveStage = (key: string, direction: -1 | 1) => {
    const ordered = [...stages].sort((left, right) => left.position - right.position);
    const index = ordered.findIndex((stage) => stage.key === key);
    const nextIndex = index + direction;
    if (index < 0 || nextIndex < 0 || nextIndex >= ordered.length) return;
    [ordered[index], ordered[nextIndex]] = [ordered[nextIndex]!, ordered[index]!];
    setStages(ordered.map((stage, position) => ({ ...stage, position })));
    setDirty(true);
  };

  const saveSettings = async () => {
    setError("");
    setNotice("");
    try {
      await action.mutateAsync({
        data: {
          action: "saveWorkshopSettings",
          data: {
            stages,
            payrollPeriod,
            payrollStartDay,
            hasSewingDepartment,
            defaultSewingPartnerId:
              hasSewingDepartment ? null : defaultSewingPartnerId || null,
          },
        },
      });
      setDirty(false);
      setNotice("تم حفظ إعدادات سير العمل والأجور.");
    } catch {
      setError("تعذر حفظ الإعدادات. تأكد من أسماء المراحل ثم حاول مجدداً.");
    }
  };

  const saveStagePrice = async (stageKey: string) => {
    const draft = stagePrices[stageKey];
    const existing = currentStagePrices.find((price) => price.stageKey === stageKey);
    try {
      await action.mutateAsync({
        data: {
          action: "saveWorkshopStagePrice",
          data: {
            stageKey,
            basis: draft?.basis ?? existing?.basis ?? "unit",
            priceDzd: Number(draft?.priceDzd ?? existing?.priceDzd ?? 0),
          },
        },
      });
      setNotice("تم حفظ سعر المرحلة.");
      setError("");
    } catch {
      setError("تعذر حفظ سعر المرحلة.");
    }
  };

  const saveModelPrice = async () => {
    if (!modelId || !modelStage || modelPrice === "") return;
    try {
      await action.mutateAsync({
        data: {
          action: "saveWorkshopStagePrice",
          data: { modelId, stageKey: modelStage, basis: modelBasis, priceDzd: Number(modelPrice) },
        },
      });
      setModelPrice("");
      setNotice("تم حفظ سعر الموديل لهذه المرحلة.");
      setError("");
    } catch {
      setError("تعذر حفظ سعر الموديل.");
    }
  };

  const moneyDraft = (stageKey: string, savedPrice?: QworxStagePrice) =>
    stagePrices[stageKey] ?? {
      basis: savedPrice?.basis ?? "unit",
      priceDzd: String(savedPrice?.priceDzd ?? ""),
    };

  return (
    <main dir={dir} className="mx-auto min-h-screen max-w-md bg-background px-5 pb-12 pt-10">
      {isSewingOwner ? (
        <Link
          to="/sewing"
          search={{ tab: "orders" }}
          className="inline-flex items-center gap-2 text-sm font-semibold text-muted-foreground"
        >
          <ArrowRight className="size-4 rtl:rotate-180" /> إدارة ورشة الخياطة
        </Link>
      ) : (
        <Link
          to="/management"
          className="inline-flex items-center gap-2 text-sm font-semibold text-muted-foreground"
        >
          <ArrowRight className="size-4 rtl:rotate-180" /> لوحة الإدارة
        </Link>
      )}
      <h1 className="mt-6 text-2xl font-extrabold">إعدادات سير العمل والأجور</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        هذه الإعدادات اختيارية. إذا لم تحفظها، يستمر سوق العمل الحالي كما هو.
      </p>

      {!isSewingOwner ? (
        <section className="mt-5 rounded-2xl bg-card p-4">
          <h2 className="font-extrabold">قسم الخياطة</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            حدّد أين تُنفّذ مراحل الخياطة في هذه الورشة.
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              type="button"
              aria-pressed={hasSewingDepartment}
              onClick={() => {
                setHasSewingDepartment(true);
                setDefaultSewingPartnerId("");
                setDirty(true);
              }}
              className={`min-h-12 rounded-xl border px-3 text-sm font-bold ${
                hasSewingDepartment
                  ? "border-primary bg-primary/10 text-foreground"
                  : "border-border"
              }`}
            >
              نعم، داخل الورشة
            </button>
            <button
              type="button"
              aria-pressed={!hasSewingDepartment}
              onClick={() => {
                setHasSewingDepartment(false);
                setDirty(true);
              }}
              className={`min-h-12 rounded-xl border px-3 text-sm font-bold ${
                !hasSewingDepartment
                  ? "border-primary bg-primary/10 text-foreground"
                  : "border-border"
              }`}
            >
              لا، لدى شريك
            </button>
          </div>
          {!hasSewingDepartment ? (
            <label className="mt-3 block text-xs font-bold text-muted-foreground">
              ورشة الخياطة الافتراضية
              <select
                value={defaultSewingPartnerId}
                onChange={(event) => {
                  setDefaultSewingPartnerId(event.target.value);
                  setDirty(true);
                }}
                className="mt-1 h-11 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground"
              >
                <option value="">اختر عند إنشاء الطلبية</option>
                {(state?.sewingPartners ?? []).map((partner) => (
                  <option key={partner.workshopId} value={partner.workshopId}>
                    {partner.name}{partner.city ? ` · ${partner.city}` : ""}
                  </option>
                ))}
              </select>
              {!state?.sewingPartners?.length ? (
                <span className="mt-1 block font-normal">
                  لا توجد ورش خياطة مرتبطة بعد؛ اربط ورشة من صفحة الخياطة.
                </span>
              ) : null}
            </label>
          ) : null}
        </section>
      ) : null}

      <section className="mt-5 rounded-2xl bg-card p-4">
        <h2 className="font-extrabold">مراحل الورشة</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          القوالب اقتراحات قابلة للتعديل وليست إعدادات تلقائية.
        </p>
        <div className="mt-3 grid grid-cols-3 gap-2">
          <Button
            type="button"
            variant="outline"
            className="min-h-11 px-2 text-xs"
            onClick={() => applyStagePreset(upholsteryPreset)}
          >
            اقتراح تنجيد
          </Button>
          <Button
            type="button"
            variant="outline"
            className="min-h-11 px-2 text-xs"
            onClick={() => applyStagePreset(sewingPreset)}
          >
            اقتراح خياطة
          </Button>
          <Button
            type="button"
            variant="outline"
            className="min-h-11 px-2 text-xs"
            onClick={() => applyStagePreset([])}
          >
            فارغ
          </Button>
        </div>
        <div className="mt-4 space-y-3">
          {sortedStages.map((stage) => (
            <div
              key={stage.key}
              className="rounded-xl border border-border p-3"
              data-testid={`stage-setting-${stage.key}`}
            >
              <div className="flex items-center gap-2">
                <Input
                  value={stage.label}
                  onChange={(event) => updateStage(stage.key, { label: event.target.value })}
                  aria-label="اسم المرحلة"
                  placeholder="اسم المرحلة"
                  className="h-11 min-w-0 flex-1"
                />
                <label className="flex min-h-11 items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={stage.active}
                    onChange={(event) => updateStage(stage.key, { active: event.target.checked })}
                  />
                  نشطة
                </label>
                <button
                  type="button"
                  onClick={() => moveStage(stage.key, -1)}
                  aria-label="نقل المرحلة للأعلى"
                  className="grid size-10 shrink-0 place-items-center rounded-lg border border-border"
                >
                  <ArrowUp className="size-4" />
                </button>
                <button
                  type="button"
                  onClick={() => moveStage(stage.key, 1)}
                  aria-label="نقل المرحلة للأسفل"
                  className="grid size-10 shrink-0 place-items-center rounded-lg border border-border"
                >
                  <ArrowDown className="size-4" />
                </button>
                <button
                  type="button"
                  onClick={() => removeStage(stage.key)}
                  aria-label="حذف المرحلة"
                  className="grid size-11 place-items-center rounded-lg text-destructive"
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
              <label className="mt-3 block text-xs font-bold text-muted-foreground">
                طريقة العمل
                <select
                  value={stage.workMode}
                  onChange={(event) =>
                    updateStage(stage.key, {
                      workMode: event.target.value as QworxWorkshopStage["workMode"],
                    })
                  }
                  className="mt-1 h-11 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground"
                >
                  {modes.map((mode) => (
                    <option key={mode.value} value={mode.value}>
                      {mode.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          ))}
          <Button
            type="button"
            variant="outline"
            className="min-h-11 w-full border-dashed"
            onClick={addStage}
          >
            <Plus className="me-2 size-4" /> إضافة مرحلة
          </Button>
        </div>
      </section>

      <section className="mt-4 rounded-2xl bg-card p-4">
        <h2 className="font-extrabold">فترة المحاسبة</h2>
        <label className="mt-3 block text-xs font-bold text-muted-foreground">
          الفترة
          <select
            value={payrollPeriod}
            onChange={(event) => setPayrollPeriod(event.target.value as typeof payrollPeriod)}
            className="mt-1 h-11 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground"
          >
            <option value="weekly">أسبوعية</option>
            <option value="biweekly">كل أسبوعين</option>
            <option value="monthly">شهرية</option>
          </select>
        </label>
        {payrollPeriod !== "monthly" && (
          <label className="mt-3 block text-xs font-bold text-muted-foreground">
            يوم بداية الفترة
            <select
              value={payrollStartDay}
              onChange={(event) => setPayrollStartDay(Number(event.target.value))}
              className="mt-1 h-11 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground"
            >
              {payrollDays.map((day, index) => (
                <option key={day} value={index}>
                  {day}
                </option>
              ))}
            </select>
          </label>
        )}
      </section>

      {sortedStages.some((stage) => stage.active) && (
        <section className="mt-4 rounded-2xl bg-card p-4">
          <h2 className="font-extrabold">سعر كل مرحلة</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            يمكن تعديل السعر قبل حجز العمل؛ السعر يُحفظ مع كل عمل جديد.
          </p>
          <div className="mt-3 space-y-3">
            {sortedStages
              .filter((stage) => stage.active)
              .map((stage) => {
                const existing = currentStagePrices.find((price) => price.stageKey === stage.key);
                const draft = moneyDraft(stage.key, existing);
                return (
                  <div key={stage.key} className="rounded-xl border border-border p-3">
                    <h3 className="text-sm font-bold">{stage.label}</h3>
                    <div className="mt-2 grid grid-cols-[1fr_1fr_auto] items-end gap-2">
                      <label className="text-[11px] font-bold text-muted-foreground">
                        طريقة التسعير
                        <select
                          value={draft.basis}
                          onChange={(event) =>
                            setStagePrices((previous) => ({
                              ...previous,
                              [stage.key]: {
                                ...draft,
                                basis: event.target.value as typeof draft.basis,
                              },
                            }))
                          }
                          className="mt-1 h-11 w-full rounded-lg border border-border bg-background px-2 text-xs text-foreground"
                        >
                          {pricingBases.map((basis) => (
                            <option key={basis.value} value={basis.value}>
                              {basis.label}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="text-[11px] font-bold text-muted-foreground">
                        السعر الافتراضي دج
                        <WesternNumericInput
                          type="text"
                          inputMode="decimal"
                          min="0"
                          step="any"
                          value={draft.priceDzd}
                          onChange={(event) =>
                            setStagePrices((previous) => ({
                              ...previous,
                              [stage.key]: { ...draft, priceDzd: event.target.value },
                            }))
                          }
                          className="mt-1 h-11 w-full rounded-lg border border-border bg-background px-2 text-sm text-foreground"
                        />
                      </label>
                      <Button
                        type="button"
                        size="icon"
                        className="size-11"
                        onClick={() => void saveStagePrice(stage.key)}
                        disabled={action.isPending || dirty || !saved}
                        aria-label={`حفظ سعر ${stage.label}`}
                      >
                        <Save className="size-4" />
                      </Button>
                    </div>
                  </div>
                );
              })}
          </div>
        </section>
      )}

      {models.length > 0 && sortedStages.some((stage) => stage.active) && (
        <section className="mt-4 rounded-2xl bg-card p-4">
          <h2 className="font-extrabold">سعر خاص بموديل</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            تجاوز سعر المرحلة الافتراضي لموديل محدد.
          </p>
          <select
            value={modelId}
            onChange={(event) => setModelId(event.target.value)}
            className="mt-3 h-11 w-full rounded-lg border border-border bg-background px-3 text-sm"
          >
            <option value="">اختر الموديل</option>
            {models.map((model) => (
              <option key={model.id} value={model.id}>
                {model.name || ("typeLabel" in model ? model.typeLabel : "") || "موديل"}
              </option>
            ))}
          </select>
          <select
            value={modelStage}
            onChange={(event) => setModelStage(event.target.value)}
            className="mt-2 h-11 w-full rounded-lg border border-border bg-background px-3 text-sm"
          >
            <option value="">اختر المرحلة</option>
            {sortedStages
              .filter((stage) => stage.active)
              .map((stage) => (
                <option key={stage.key} value={stage.key}>
                  {stage.label}
                </option>
              ))}
          </select>
          <select
            value={modelBasis}
            onChange={(event) => setModelBasis(event.target.value as typeof modelBasis)}
            className="mt-2 h-11 w-full rounded-lg border border-border bg-background px-3 text-sm"
          >
            {pricingBases.map((basis) => (
              <option key={basis.value} value={basis.value}>
                {basis.label}
              </option>
            ))}
          </select>
          <div className="mt-2 flex gap-2">
            <WesternNumericInput
              type="text"
              inputMode="decimal"
              min="0"
              step="any"
              value={modelPrice}
              onChange={(event) => setModelPrice(event.target.value)}
              placeholder="السعر لكل قطعة دج"
              aria-label="السعر الخاص بالموديل"
              className="h-11 flex-1 rounded-lg border border-border bg-background px-3 text-sm"
            />
            <Button
              type="button"
              className="min-h-11"
              disabled={
                action.isPending || dirty || !saved || !modelId || !modelStage || modelPrice === ""
              }
              onClick={() => void saveModelPrice()}
            >
              حفظ السعر
            </Button>
          </div>
          {modelPrices.length > 0 && (
            <p className="mt-3 text-xs text-muted-foreground">
              {modelPrices.length} سعر خاص محفوظ.
            </p>
          )}
        </section>
      )}

      {error && (
        <p role="alert" className="mt-4 text-sm text-destructive">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="mt-4 text-sm font-semibold text-emerald-700">
          {notice}
        </p>
      )}
      <Button
        type="button"
        className="mt-5 min-h-12 w-full"
        onClick={() => void saveSettings()}
        disabled={action.isPending}
      >
        <Save className="me-2 size-4" /> حفظ إعدادات الورشة
      </Button>
    </main>
  );
}
