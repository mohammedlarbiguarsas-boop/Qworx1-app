import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  ArrowRight,
  ChevronDown,
  CircleHelp,
  Copy,
  Layers3,
  Minus,
  Pencil,
  Plus,
  Ruler,
  Save,
  Sofa,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";

import { QuantityCounter } from "@/components/QuantityCounter";
import { WesternNumericInput } from "@/components/WesternNumericInput";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { useI18n } from "@/lib/i18n";
import { formatNumber } from "@/lib/number-format";
import {
  useQworxState,
  type QworxWorkshopModel,
  type QworxWorkshopMaterialCost,
} from "@/lib/qworx";
import {
  cloneSalonVariant,
  groupSalonVariants,
  salonVariantLabel,
  type SalonVariantGroup,
} from "@/lib/salon-variants";
import {
  calculateSalonCost,
  calculateSalonScale,
  normalizeSalonModel,
  reconcileSalonCornerPieces,
  scaleSalonMaterials,
  suggestedPieces,
  type SalonPiece,
  type SalonShape,
} from "@/lib/simple-salon";

export const Route = createFileRoute("/management/models")({ component: WorkshopModels });

type PieceDraft = { id: string; name: string; length: string; requiredCorner?: boolean };
type MaterialDraft = {
  id: string;
  name: string;
  quantity: string;
  unit: string;
  unitPrice: string;
  inventoryItemId: string;
  fixed: boolean;
  manualPrice: boolean;
};
type StageKey = "carcass" | "padding" | "assembly";
type StageDraft = Record<StageKey, string>;

const stageNames: Array<{ key: StageKey; label: string }> = [
  { key: "carcass", label: "الهيكل" },
  { key: "padding", label: "التبناج" },
  { key: "assembly", label: "التنجيد والتركيب" },
];
const piecePresets = ["1p", "2p", "3p", "فرماجة", "مادونة", "قطعة مخصصة"];
const shapeOptions: Array<{ key: SalonShape; label: string }> = [
  { key: "normal", label: "عادي" },
  { key: "L", label: "L" },
  { key: "L_madouna", label: "L بمادونة" },
  { key: "U", label: "U" },
  { key: "U_madouna", label: "U بمادونة" },
];
const unitOptions = [
  ["piece", "قطعة"],
  ["meter", "متر"],
  ["kg", "كغ"],
  ["board", "لوح"],
  ["box", "علبة"],
  ["roll", "رول"],
  ["liter", "لتر"],
  ["bag", "كيس"],
];
const uid = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const n = (value: string | number | null | undefined) => {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
};
const money = (value: number) =>
  formatNumber(value, { maximumFractionDigits: 2 });
const niceNumber = (value: number) =>
  formatNumber(value, { maximumFractionDigits: 2 });
const labelUnit = (unit: string) =>
  unitOptions.find(([value]) => value === unit)?.[1] ?? unit;
type ModelEditorState = {
  mode: "newSalon" | "newVariant" | "copyVariant" | "editVariant";
  key: string;
  salonId?: string;
  salonName: string;
  model: QworxWorkshopModel | null;
};

function WorkshopModels() {
  const { dir } = useI18n();
  const navigate = useNavigate();
  const { state, action, isLoading, isError, refetch } = useQworxState(undefined, {
    includeWorkshopCalculator: true,
  });
  const profile = state?.profile;
  const models = state?.workshopModels ?? [];
  const salons = state?.workshopSalons ?? [];
  const salonGroups = groupSalonVariants(models, salons);
  const costs = state?.materialCosts ?? [];
  const inventory = (state?.inventory ?? []).filter((item) => item.category !== "منتجات جاهزة");
  const busy = action.isPending;
  const [editor, setEditor] = useState<ModelEditorState | null>(null);
  const [expandedSalonId, setExpandedSalonId] = useState("");
  const [notice, setNotice] = useState<{ kind: "success" | "error"; message: string } | null>(null);
  const [calculatorModelId, setCalculatorModelId] = useState("");
  const [calculatorSalonId, setCalculatorSalonId] = useState("");
  const [calculatorOpen, setCalculatorOpen] = useState(false);
  const [onboardingFinished, setOnboardingFinished] = useState(false);
  useEffect(() => {
    if (window.sessionStorage.getItem("qworx.open-salon-calculator") !== "true") return;
    window.sessionStorage.removeItem("qworx.open-salon-calculator");
    setCalculatorOpen(true);
  }, []);
  const onboardingPending =
    profile?.role === "workshopOwner" &&
    profile.profileDetails?.onboardingStage === "models" &&
    !onboardingFinished;

  useEffect(() => {
    if (onboardingPending && editor === null) {
      setEditor({ mode: "newSalon", key: "new-salon-onboarding", salonName: "", model: null });
    }
  }, [editor, onboardingPending]);

  const finishOnboarding = async () => {
    if (!profile) return;
    setOnboardingFinished(true);
    try {
      await action.mutateAsync({
        data: {
          action: "editProfile",
          data: {
            name: profile.name,
            bio: profile.bio,
            city: profile.city,
            phone: profile.phone,
            avatarUrl: profile.avatarUrl,
            coverUrl: profile.coverUrl,
            specialties: profile.specialties,
            profileDetails: {
              ...(profile.profileDetails ?? {}),
              onboardingStage: "complete",
            },
          },
        },
      });
      await navigate({ to: "/" });
    } catch {
      setOnboardingFinished(false);
      setNotice({ kind: "error", message: "تعذر إكمال البداية. حاول مرة أخرى." });
    }
  };

  const run = async (
    actionName: "saveWorkshopModel" | "deleteWorkshopModel" | "deleteWorkshopSalon",
    data: Record<string, unknown>,
  ) => {
    setNotice(null);
    try {
      await action.mutateAsync({ data: { action: actionName, data } });
      setNotice({
        kind: "success",
        message:
          actionName === "deleteWorkshopModel"
            ? "تم حذف النوع."
            : actionName === "deleteWorkshopSalon"
              ? "تم حذف الصالون وأنواعه."
              : "تم حفظ التغيير.",
      });
      return true;
    } catch {
      setNotice({ kind: "error", message: "تعذر حفظ التغيير. حاول مرة أخرى." });
      return false;
    }
  };

  const selectedCalculatorSalon =
    salonGroups.find((salon) => salon.id === calculatorSalonId) ?? salonGroups[0];
  const selectedCalculatorModel =
    selectedCalculatorSalon?.variants.find((model) => model.id === calculatorModelId) ??
    selectedCalculatorSalon?.variants[0] ??
    null;
  const selectedCalculatorSalonId = selectedCalculatorSalon?.id ?? "";
  const openCalculator = (modelId?: string) => {
    if (modelId) {
      const model = models.find((entry) => entry.id === modelId);
      setCalculatorModelId(modelId);
      setCalculatorSalonId(model?.salonId || model?.id || "");
    } else {
      const currentSalon = salonGroups.find((salon) => salon.id === calculatorSalonId);
      if (!currentSalon?.variants.length) {
        const nextSalon = salonGroups.find((salon) => salon.variants.length) ?? salonGroups[0];
        if (nextSalon) {
          setCalculatorSalonId(nextSalon.id);
          setCalculatorModelId(nextSalon.variants[0]?.id ?? "");
        }
      }
    }
    setCalculatorOpen(true);
  };
  const saveModelCurrentLength = async (
    model: QworxWorkshopModel,
    pieceId: string,
    lengthCm: number,
  ) => {
    const normalized = normalizeSalonModel(model, inventory, costs);
    const storedComponents = model.components ?? [];
    const components = normalized.pieces.map((piece) => {
      const stored = storedComponents.find((component) => component.id === piece.id);
      return {
        id: piece.id,
        name: piece.name,
        defaultQuantity: stored?.defaultQuantity ?? 1,
        length: piece.id === pieceId ? lengthCm : piece.lengthCm,
        lengthUnit: "cm",
        laborCost: stored?.laborCost ?? 0,
        materialUse: stored?.materialUse ?? [],
      };
    });
    await action.mutateAsync({
      data: {
        action: "saveWorkshopModel",
        data: {
          modelId: model.id,
          name: model.name ?? "",
          type: model.type,
          typeLabel: model.typeLabel,
          sofaType: model.sofaType,
          category: model.category,
          standardLengthCm: model.standardLengthCm,
          standardWidthCm: model.standardWidthCm,
          seatCount: model.seatCount,
          woodQuantity: model.woodQuantity,
          fabricQuantity: model.fabricQuantity,
          foamQuantity: model.foamQuantity,
          glueQuantity: model.glueQuantity,
          agrafesQuantity: model.agrafesQuantity,
          laborCost: model.laborCost,
          salePrice: model.salePrice ?? null,
          components,
        },
      },
    });
    await refetch();
  };

  const deleteModel = async (model: QworxWorkshopModel) => {
    if (!window.confirm(`حذف النوع «${salonVariantLabel(model)}»؟ سيبقى الصالون وبقية أنواعه.`)) return;
    await run("deleteWorkshopModel", { modelId: model.id });
  };
  const deleteSalon = async (salon: SalonVariantGroup<QworxWorkshopModel>) => {
    if (!window.confirm(`حذف الصالون «${salon.name}» وجميع أنواعه؟ لا يمكن التراجع عن ذلك.`)) return;
    await run("deleteWorkshopSalon", { salonId: salon.id });
    if (expandedSalonId === salon.id) setExpandedSalonId("");
  };

  return (
    <main dir={dir} className="min-h-[100dvh] bg-[#f2f1e9] px-4 pb-20 pt-5 text-[#23322e] sm:px-7 sm:pt-8">
      <div className="mx-auto max-w-5xl">
        <Link
          to="/management"
          data-testid="link-management"
          className="inline-flex min-h-10 items-center gap-2 rounded-full px-1 text-sm font-semibold text-[#66746d] transition hover:text-[#174d40]"
        >
          <ArrowRight className="size-4 rtl:rotate-180" /> إدارة الورشة
        </Link>

        <header className="relative mt-5 overflow-hidden rounded-[2rem] bg-[#1d5145] px-5 py-7 text-[#f5f3e9] sm:px-8 sm:py-9">
          <div className="pointer-events-none absolute -left-10 -top-16 size-56 rounded-full border border-[#b7c7ad]/20" />
          <div className="pointer-events-none absolute -left-2 -top-8 size-40 rounded-full border border-[#b7c7ad]/20" />
          <div className="relative max-w-2xl">
            <p className="text-xs font-bold tracking-[0.16em] text-[#d2ba91]">صالونات الورشة</p>
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">صالوناتك وأنواعها</h1>
            <p className="mt-3 max-w-xl text-sm leading-6 text-[#dce4d8]">
              اكتب اسم الصالون مرة واحدة، ثم أضف له أنواعاً مختلفة بقطعها وموادها وأجورها.
            </p>
            <button
              type="button"
              data-testid="button-open-size-calculator"
              onClick={() => openCalculator()}
              className="mt-4 inline-flex min-h-12 items-center gap-2 rounded-xl bg-[#f5f3e9] px-4 text-sm font-extrabold text-[#1d5145]"
            >
              <Ruler className="size-4" /> حاسبة المقاسات
            </button>
          </div>
          <div className="absolute bottom-5 left-5 hidden size-16 items-center justify-center rounded-2xl border border-white/15 bg-white/10 sm:flex">
            <Sofa className="size-8 text-[#e2c99f]" strokeWidth={1.5} />
          </div>
        </header>

        {notice ? (
          <div
            role="status"
            data-testid="status-model-notice"
            className={`mt-4 flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm font-semibold ${
              notice.kind === "success"
                ? "border-[#c5dac7] bg-[#e5efe4] text-[#315d40]"
                : "border-[#e8c6bd] bg-[#f9e8e3] text-[#984c39]"
            }`}
          >
            <span>{notice.message}</span>
            <button type="button" aria-label="إغلاق التنبيه" data-testid="button-close-notice" onClick={() => setNotice(null)}>
              <X className="size-4" />
            </button>
          </div>
        ) : null}

        <section className="mt-8" aria-labelledby="saved-models-heading">
          <div className="mb-4 flex items-end justify-between gap-3">
            <div>
              <p className="text-xs font-bold tracking-wide text-[#a66648]">مرجع الورشة</p>
              <h2 id="saved-models-heading" className="mt-1 text-xl font-extrabold">الصالونات المحفوظة</h2>
            </div>
            {!editor ? (
              <button
                type="button"
                data-testid="button-add-salon"
                onClick={() =>
                  setEditor({
                    mode: "newSalon",
                    key: `new-salon-${uid()}`,
                    salonName: "",
                    model: null,
                  })
                }
                className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-[#dce9dc] px-4 text-sm font-extrabold text-[#28563f] transition hover:bg-[#cfdfd0]"
              >
                <Plus className="size-4" /> إضافة صالون
              </button>
            ) : null}
          </div>

          {onboardingPending ? (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e2e5da] bg-[#f8f7f0] px-4 py-3">
              <p className="text-sm text-[#68766d]">يمكنك إضافة الموديل الآن أو إكماله لاحقاً.</p>
              <button type="button" data-testid="button-skip-initial-model" onClick={() => void finishOnboarding()} className="min-h-12 rounded-xl px-4 text-sm font-bold text-[#477052] underline underline-offset-4">تخطّي والذهاب للرئيسية</button>
            </div>
          ) : null}

          {editor ? (
            <ModelEditor
              key={editor.key}
              model={editor.model}
              salonName={editor.salonName}
              newSalon={editor.mode === "newSalon"}
              copying={editor.mode === "copyVariant"}
              inventory={inventory}
              costs={costs}
              stagePrices={state?.workshopModelStagePrices ?? []}
              busy={busy}
              onCancel={() => onboardingPending ? void finishOnboarding() : setEditor(null)}
              onSave={async (payload) => {
                const success = await run("saveWorkshopModel", {
                  ...(editor.mode === "editVariant" && editor.model
                    ? { modelId: editor.model.id }
                    : {}),
                  ...(editor.salonId ? { salonId: editor.salonId } : {}),
                  ...payload,
                });
                if (success) {
                  setEditor(null);
                  if (editor.salonId) setExpandedSalonId(editor.salonId);
                  if (onboardingPending) await finishOnboarding();
                }
              }}
            />
          ) : null}

          {isLoading ? (
            <div role="status" data-testid="status-models-loading" className="grid gap-3 sm:grid-cols-2">
              {[0, 1].map((i) => <div key={i} className="h-36 animate-pulse rounded-2xl bg-[#e3e4da]" />)}
              <span className="sr-only">جارٍ تحميل الموديلات</span>
            </div>
          ) : isError ? (
            <div data-testid="status-models-error" className="rounded-2xl border border-[#e7cbc1] bg-[#faf0ec] p-5">
              <p className="font-bold text-[#804b3b]">ما قدرناش نحمّل الموديلات.</p>
              <button type="button" data-testid="button-retry-models" onClick={() => void refetch()} className="mt-3 min-h-12 rounded-lg bg-[#8c5844] px-4 text-sm font-bold text-white">إعادة المحاولة</button>
            </div>
          ) : salonGroups.length ? (
            <div className="space-y-3">
              {salonGroups.map((salon) => (
                <section
                  key={salon.id}
                  data-testid={`card-workshop-salon-${salon.id}`}
                  className="overflow-hidden rounded-2xl border border-[#e0e1d8] bg-[#fbfaf5]"
                >
                  <div className="flex items-start gap-2 p-4">
                    <button
                      type="button"
                      aria-expanded={expandedSalonId === salon.id}
                      data-testid={`button-open-salon-${salon.id}`}
                      onClick={() =>
                        setExpandedSalonId((current) => current === salon.id ? "" : salon.id)
                      }
                      className="min-w-0 flex-1 text-start"
                    >
                      <span className="block truncate text-lg font-extrabold">{salon.name}</span>
                      <span className="mt-1 block text-xs text-[#758078]">
                        {salon.variants.length} أنواع
                        {salon.variants.length
                          ? ` · ${salon.variants.map(salonVariantLabel).join(" · ")}`
                          : " · لا توجد أنواع بعد"}
                      </span>
                    </button>
                    <button
                      type="button"
                      data-testid={`button-add-salon-variant-${salon.id}`}
                      onClick={() => {
                        setExpandedSalonId(salon.id);
                        setEditor({
                          mode: "newVariant",
                          key: `new-variant-${uid()}`,
                          salonId: salon.id,
                          salonName: salon.name,
                          model: null,
                        });
                      }}
                      className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-xl bg-[#e4eee1] px-3 text-xs font-extrabold text-[#315e43]"
                    >
                      <Plus className="size-4" /> إضافة نوع
                    </button>
                    <button
                      type="button"
                      data-testid={`button-delete-salon-${salon.id}`}
                      onClick={() => void deleteSalon(salon)}
                      disabled={busy}
                      aria-label={`حذف الصالون ${salon.name}`}
                      className="flex size-11 shrink-0 items-center justify-center rounded-xl text-[#a26350] hover:bg-[#f6e9e4] disabled:opacity-50"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                  {expandedSalonId === salon.id ? (
                    <div className="grid gap-3 border-t border-[#ecebe3] bg-[#f6f6ef] p-3 sm:grid-cols-2">
                      {salon.variants.map((model) => (
                        <ModelCard
                          key={model.id}
                          model={model}
                          variantLabel={salonVariantLabel(model)}
                          costs={costs}
                          inventory={inventory}
                          stagePrices={state?.workshopModelStagePrices ?? []}
                          onEdit={() =>
                            setEditor({
                              mode: "editVariant",
                              key: `edit-variant-${model.id}`,
                              salonId: salon.id,
                              salonName: salon.name,
                              model,
                            })
                          }
                          onCopy={() =>
                            setEditor({
                              mode: "copyVariant",
                              key: `copy-variant-${model.id}-${uid()}`,
                              salonId: salon.id,
                              salonName: salon.name,
                              model: cloneSalonVariant(model),
                            })
                          }
                          onCalculate={() => openCalculator(model.id)}
                          onDelete={() => void deleteModel(model)}
                          busy={busy}
                        />
                      ))}
                    </div>
                  ) : null}
                </section>
              ))}
            </div>
          ) : (
            <div data-testid="empty-models" className="rounded-[1.75rem] border border-dashed border-[#bdcdbf] bg-[#f8f7f0] px-5 py-9 text-center">
              <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-[#e7eee4] text-[#4a765b]"><Sofa className="size-7" /></div>
              <h3 className="mt-4 text-lg font-extrabold">ابدأ بأول صالون من ورشتك</h3>
              <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-[#738078]">أضف اسم الصالون وأنواعه ومقاساتها وموادها وأجورها.</p>
              {!editor ? <button type="button" data-testid="button-create-first-salon" onClick={() => setEditor({ mode: "newSalon", key: `new-salon-${uid()}`, salonName: "", model: null })} className="mt-5 min-h-12 rounded-xl bg-[#1d5145] px-5 text-sm font-bold text-white">إضافة أول صالون</button> : null}
            </div>
          )}
        </section>
      </div>
      <Dialog open={calculatorOpen} onOpenChange={setCalculatorOpen}>
        <DialogContent
          dir={dir}
          data-testid="dialog-size-calculator"
          className="!fixed !inset-0 !left-0 !top-0 !z-50 !h-[100dvh] !w-full !max-w-none !translate-x-0 !translate-y-0 !gap-0 !overflow-y-auto !rounded-none !border-0 !bg-[#f2f1e9] !p-4 !pt-5 sm:!p-7 [&>button]:hidden"
        >
          <div className="mx-auto w-full max-w-5xl">
            <div className="mb-5 flex items-center justify-between gap-3">
              <button
                type="button"
                data-testid="button-close-size-calculator"
                onClick={() => setCalculatorOpen(false)}
                className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-white px-4 text-sm font-extrabold text-[#315c49] shadow-sm"
              >
                <ArrowRight className="size-4" /> رجوع
              </button>
              <div className="text-end">
                <DialogTitle className="text-xl font-extrabold text-[#23322e]">
                  حاسبة المقاسات
                </DialogTitle>
                <DialogDescription className="mt-1 text-xs text-[#748078]">
                  عدّل أطوال القطع لمقارنة التكلفة والاستهلاك.
                </DialogDescription>
              </div>
            </div>
            {isLoading ? (
              <div
                role="status"
                data-testid="status-calculator-loading"
                className="h-64 animate-pulse rounded-2xl bg-[#e3e4da]"
              >
                <span className="sr-only">جارٍ تحميل الحاسبة</span>
              </div>
            ) : isError ? (
              <div
                data-testid="status-calculator-error"
                className="rounded-2xl border border-[#e7cbc1] bg-[#faf0ec] p-5 text-sm text-[#804b3b]"
              >
                الحاسبة غير متاحة حالياً. أعد تحميل الصفحة أو حاول بعد قليل.
              </div>
            ) : salonGroups.length ? (
              <Calculator
                key={selectedCalculatorModel?.id ?? "no-model"}
                salons={salonGroups}
                selectedSalonId={selectedCalculatorSalonId}
                selectedModel={selectedCalculatorModel}
                onSelectSalon={(salonId) => {
                  const next = salonGroups.find((salon) => salon.id === salonId);
                  setCalculatorSalonId(salonId);
                  setCalculatorModelId(next?.variants[0]?.id ?? "");
                }}
                onSelectModel={setCalculatorModelId}
                costs={costs}
                stagePrices={state?.workshopModelStagePrices ?? []}
                inventory={inventory}
                onSaveCurrentLength={saveModelCurrentLength}
              />
            ) : (
              <div
                data-testid="empty-calculator"
                className="flex items-start gap-3 rounded-2xl border border-[#e2dfd3] bg-[#f8f7f0] p-4 text-sm leading-6 text-[#69766f]"
              >
                <CircleHelp className="mt-0.5 size-5 shrink-0 text-[#8c795b]" />
                <p>احفظ موديل صالون أولاً، وبعدها تقدر تجرب عليه أطوالاً مختلفة.</p>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </main>
  );
}
function ModelEditor({
  model,
  salonName: initialSalonName,
  newSalon,
  copying,
  inventory,
  costs,
  stagePrices,
  busy,
  onCancel,
  onSave,
}: {
  model: QworxWorkshopModel | null;
  salonName: string;
  newSalon: boolean;
  copying: boolean;
  inventory: Array<{ id: string; name: string; unit: string }>;
  costs: QworxWorkshopMaterialCost[];
  stagePrices: Array<{ modelId?: string; stageKey: string; priceDzd: number }>;
  busy: boolean;
  onCancel: () => void;
  onSave: (payload: Record<string, unknown>) => Promise<void>;
}) {
  const normalizedModel = model ? normalizeSalonModel(model, inventory, costs) : null;
  const [salonName, setSalonName] = useState(initialSalonName);
  const [shape, setShape] = useState(normalizedModel?.shape ?? "normal");
  const [seatCount, setSeatCount] = useState(normalizedModel?.seatCount ?? 1);
  const [pieces, setPieces] = useState<PieceDraft[]>(() => {
    const normalized = normalizedModel?.pieces ?? [];
    const requiredNames = suggestedPieces(normalizedModel?.shape ?? "normal", 0);
    let requiredLeft = requiredNames.length;
    return normalized.map((piece) => {
      const requiredCorner =
        requiredLeft > 0 &&
        ["فرماجة", "مادونة"].includes(piece.name.trim());
      if (requiredCorner) requiredLeft -= 1;
      return {
        id: piece.id || uid(),
        name: piece.name,
        length: piece.lengthCm == null ? "" : String(piece.lengthCm),
        ...(requiredCorner ? { requiredCorner: true } : {}),
      };
    });
  });
  const [materials, setMaterials] = useState<MaterialDraft[]>(() =>
    normalizedModel?.materials.map((material) => ({
      id: material.key,
      name: material.label,
      quantity: String(material.quantity),
      unit: material.unit,
      unitPrice: material.unitPrice == null ? "" : String(material.unitPrice),
      inventoryItemId: material.inventoryItemId ?? "",
      fixed: material.fixed,
      manualPrice: material.manualPrice ?? false,
    })) ?? [],
  );
  const existingStagePrices = stagePrices.filter((entry) => entry.modelId === model?.id);
  const [labor, setLabor] = useState<StageDraft>({
    carcass: String(existingStagePrices.find((entry) => entry.stageKey === "carcass")?.priceDzd ?? 0),
    padding: String(existingStagePrices.find((entry) => entry.stageKey === "padding")?.priceDzd ?? 0),
    assembly: String(existingStagePrices.find((entry) => entry.stageKey === "assembly")?.priceDzd ?? model?.laborCost ?? 0),
  });
  const [salePrice, setSalePrice] = useState(model?.salePrice ?? "");
  const [error, setError] = useState("");

  const materialTotal = materials.reduce((sum, item) => {
    const linked = inventory.find((entry) => entry.id === item.inventoryItemId);
    const knownCost = costs.find((entry) =>
      entry.materialKey === item.id ||
      (linked && entry.inventoryItemId === linked.id) ||
      (entry.label.trim() === item.name.trim() && entry.unit === item.unit),
    );
    const cost =
      item.manualPrice && item.unitPrice.trim()
        ? n(item.unitPrice)
        : knownCost?.unitCost ?? (item.unitPrice.trim() ? n(item.unitPrice) : undefined);
    return sum + (cost === undefined ? 0 : n(item.quantity) * n(cost));
  }, 0);
  const laborTotal = Object.values(labor).reduce((sum, value) => sum + n(value), 0);
  const hasMissingCost = materials.some((item) => {
    const linked = inventory.find((entry) => entry.id === item.inventoryItemId);
    const knownCost = costs.some((entry) =>
      entry.materialKey === item.id ||
      (linked && entry.inventoryItemId === linked.id) ||
      (entry.label.trim() === item.name.trim() && entry.unit === item.unit),
    );
    return !knownCost && !(item.manualPrice && item.unitPrice.trim());
  });
  const currentCost = materialTotal + laborTotal;

  const updatePiece = (id: string, patch: Partial<PieceDraft>) =>
    setPieces((current) => current.map((piece) => piece.id === id ? { ...piece, ...patch } : piece));
  const updateMaterial = (id: string, patch: Partial<MaterialDraft>) =>
    setMaterials((current) => current.map((item) => item.id === id ? { ...item, ...patch } : item));
  const addPiece = (pieceName: string) => {
    setPieces((current) => [
      ...current,
      {
        id: uid(),
        name: pieceName === "قطعة مخصصة" ? "قطعة جديدة" : pieceName,
        length: "",
      },
    ]);
  };
  const changeShape = (nextShape: SalonShape) => {
    setShape(nextShape);
    setPieces((current) =>
      reconcileSalonCornerPieces(nextShape, current, (pieceName) => ({
        id: uid(),
        name: pieceName,
        length: "",
        requiredCorner: true,
      })),
    );
  };
  const addMaterial = () =>
    setMaterials((current) => [
      ...current,
      {
        id: `custom_${uid()}`,
        name: "",
        quantity: "1",
        unit: "piece",
        unitPrice: "",
        inventoryItemId: "",
        fixed: false,
        manualPrice: false,
      },
    ]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    if (newSalon && !salonName.trim()) { setError("اكتب اسم الصالون."); return; }
    if (!pieces.length || pieces.some((piece) => !piece.name.trim() || n(piece.length) <= 0)) {
      setError("أضف اسم وطولاً صحيحاً لكل قطعة."); return;
    }
    if (materials.some((item) => !item.name.trim() || n(item.quantity) < 0)) {
      setError("تحقق من اسم وكمية كل مادة."); return;
    }
    const materialUses = materials.filter((item) => n(item.quantity) > 0).map((item) => {
      const linked = inventory.find((entry) => entry.id === item.inventoryItemId);
      const known = costs.find(
        (entry) =>
          (linked && entry.inventoryItemId === linked.id) ||
          (entry.label.trim() === item.name.trim() && entry.unit === item.unit),
      );
      const key = linked ? known?.materialKey ?? `inventory_${linked.id}` : known?.materialKey ?? item.id;
      return {
        materialKey: key,
        label: item.name.trim(),
        quantity: n(item.quantity),
        unit: item.unit,
        scaleWithLength: !item.fixed,
        ...(item.manualPrice && item.unitPrice.trim() ? { unitCost: n(item.unitPrice) } : {}),
        ...(linked ? { inventoryItemId: linked.id } : {}),
      };
    });
    const linkedQuantities = new Map<string, number>();
    for (const material of materials) {
      if (!material.inventoryItemId || n(material.quantity) <= 0) continue;
      linkedQuantities.set(
        material.inventoryItemId,
        (linkedQuantities.get(material.inventoryItemId) ?? 0) + n(material.quantity),
      );
    }
    const payload = {
      name: salonName.trim() || model?.salonName || model?.name || "",
      salonName: salonName.trim() || model?.salonName || model?.name || "",
      variantName: [
        shapeOptions.find((item) => item.key === shape)?.label ?? shape,
        `${seatCount} مقاعد`,
      ].join(" · "),
      category: model?.category ?? "",
      type: shape.startsWith("L") ? "corner_l" : shape.startsWith("U") ? "corner_u" : "other",
      typeLabel: shapeOptions.find((item) => item.key === shape)?.label ?? shape,
      sofaType: shape,
      seatCount,
      standardLengthCm: model?.standardLengthCm ?? null,
      standardWidthCm: model?.standardWidthCm ?? null,
      woodQuantity: model?.woodQuantity ?? 0,
      fabricQuantity: model?.fabricQuantity ?? 0,
      foamQuantity: model?.foamQuantity ?? 0,
      glueQuantity: model?.glueQuantity ?? 0,
      agrafesQuantity: model?.agrafesQuantity ?? 0,
      laborCost: laborTotal,
      salePrice: salePrice.trim() ? n(salePrice) : null,
      components: pieces.map((piece, index) => ({
        id: piece.id,
        name: piece.name.trim(),
        defaultQuantity: 1,
        length: n(piece.length),
        lengthUnit: "cm",
        laborCost: index === 0 ? laborTotal : 0,
        materialUse: index === 0 ? materialUses : [],
      })),
      materialItems: [...linkedQuantities].map(([materialId, quantity]) => ({
        materialId,
        quantity,
      })),
      stagePrices: stageNames.map(({ key }) => ({
        stageKey: key,
        basis: "unit",
        priceDzd: n(labor[key]),
      })),
    };
    await onSave(payload);
  };

  return (
    <form onSubmit={(event) => void submit(event)} data-testid="form-workshop-model" className="mb-5 rounded-[1.75rem] border border-[#d9ded3] bg-[#fbfaf5] p-4 shadow-[0_12px_35px_rgba(43,65,54,0.06)] sm:p-6">
      <div className="flex items-start justify-between gap-3 border-b border-[#e8e6dc] pb-4">
        <div>
          <p className="text-xs font-bold tracking-wide text-[#a66648]">
            {newSalon ? "صالون جديد" : copying ? "نسخ نوع" : model ? "تعديل النوع" : "نوع جديد"}
          </p>
          <h3 className="mt-1 text-xl font-extrabold">
            {newSalon ? "أضف صالوناً ونوعه الأول" : copying ? "عدّل ما يختلف فقط" : model ? "حدّث تفاصيل النوع" : "أضف نوعاً للصالون"}
          </h3>
          {!newSalon ? (
            <p className="mt-1 text-sm text-[#69766f]">
              الصالون: {salonName || model?.salonName || model?.name}
            </p>
          ) : null}
        </div>
         <button type="button" data-testid="button-cancel-model" onClick={onCancel} aria-label="إلغاء" className="flex size-12 items-center justify-center rounded-xl border border-[#e2e3da] text-[#67756d]"><X className="size-5" /></button>
      </div>

      <div className="mt-5 grid gap-5">
        <div className={`grid gap-4 ${newSalon ? "sm:grid-cols-[1.4fr_1fr]" : ""}`}>
          {newSalon ? (
            <label className="block text-sm font-bold text-[#516159]">اسم الصالون
              <input value={salonName} onChange={(event) => setSalonName(event.target.value)} maxLength={80} required placeholder="مثال: أرينا" data-testid="input-salon-name" className="mt-2 h-12 w-full rounded-xl border border-[#d8ddd3] bg-[#fffefa] px-3 text-base font-semibold text-[#293a33] outline-none focus:border-[#5d8b68]" />
            </label>
          ) : null}
          <fieldset>
            <legend className="text-sm font-bold text-[#516159]">الشكل</legend>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {shapeOptions.map((option) => (
                <button key={option.key} type="button" aria-pressed={shape === option.key} data-testid={`button-model-shape-${option.key}`} onClick={() => changeShape(option.key)} className={`min-h-12 rounded-xl border text-sm font-extrabold transition ${shape === option.key ? "border-[#528264] bg-[#e4efe3] text-[#28593c]" : "border-[#e0e1d8] bg-[#fffefa] text-[#67736b]"}`}>{option.label}</button>
              ))}
            </div>
          </fieldset>
        </div>
        <p className="-mt-3 text-xs text-[#7b857c]">عدد المقاعد مستقل عن شكل الصالون وقطعه.</p>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#f1f1e8] px-3 py-3 sm:px-4">
          <div><p className="text-sm font-extrabold">عدد المقاعد</p><p className="mt-0.5 text-xs text-[#7b857c]">اختر العدد بحرية</p></div>
          <QuantityCounter value={seatCount} min={1} step={1} onChange={(next) => setSeatCount(Math.max(1, Math.floor(next)))} ariaLabel="عدد المقاعد" testId="counter-model-seats" unit="مقاعد" />
        </div>

        <section aria-labelledby="pieces-heading">
          <div className="flex items-end justify-between gap-2">
            <div><h4 id="pieces-heading" className="font-extrabold">قطع الموديل وأطوالها</h4><p className="mt-1 text-xs text-[#7b857c]">الأطوال بالسنتيمتر. أضف القطع التي يتكوّن منها الصالون.</p></div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
             {piecePresets.map((preset) => <button key={preset} type="button" data-testid={`button-add-piece-${preset}`} onClick={() => addPiece(preset)} className="min-h-12 rounded-full border border-[#d7ded4] bg-[#f2f5ef] px-3 text-xs font-bold text-[#4c6854] hover:bg-[#e6eee4]"><Plus className="me-1 inline size-3.5" />{preset}</button>)}
          </div>
          <div className="mt-3 space-y-2">
            {pieces.map((piece, index) => (
              <div key={piece.id} data-testid={`row-model-piece-${index}`} className="grid grid-cols-[minmax(0,1fr)_minmax(95px,0.7fr)_40px] items-end gap-2 rounded-xl border border-[#e7e6dc] bg-[#fffefa] p-2.5">
                <label className="text-xs font-bold text-[#707c73]">اسم القطعة
                   <input value={piece.name} onChange={(event) => updatePiece(piece.id, { name: event.target.value })} maxLength={50} data-testid={`input-piece-name-${index}`} className="mt-1 h-12 w-full rounded-lg border border-[#e1e3da] bg-white px-2 text-sm font-semibold text-[#304139]" />
                </label>
                <label className="text-xs font-bold text-[#707c73]">الطول · سم
                   <WesternNumericInput value={piece.length} onChange={(event) => updatePiece(piece.id, { length: event.currentTarget.value })} min="1" step="any" data-testid={`input-piece-length-${index}`} className="mt-1 h-12 w-full rounded-lg border border-[#e1e3da] bg-white px-2 text-center text-sm font-bold tabular-nums text-[#304139]" />
                </label>
                 <button type="button" aria-label={`حذف ${piece.name}`} title={piece.requiredCorner ? "قطعة الركن مطلوبة لهذا الشكل" : undefined} disabled={piece.requiredCorner} data-testid={`button-remove-piece-${index}`} onClick={() => setPieces((current) => current.filter((entry) => entry.id !== piece.id))} className="mb-0.5 flex size-12 items-center justify-center rounded-lg text-[#a36b59] hover:bg-[#f7e9e4] disabled:cursor-not-allowed disabled:opacity-35"><Minus className="size-4" /></button>
              </div>
            ))}
          </div>
        </section>

        <section aria-labelledby="materials-heading">
          <div className="flex items-end justify-between gap-2">
            <div><h4 id="materials-heading" className="font-extrabold">المواد المستهلكة</h4><p className="mt-1 text-xs text-[#7b857c]">السعر اختياري. المواد غير الثابتة تزيد وتنقص مع الطول.</p></div>
             <button type="button" data-testid="button-add-model-material" onClick={addMaterial} className="inline-flex min-h-12 items-center gap-1 rounded-lg px-2 text-xs font-extrabold text-[#3e714d]"><Plus className="size-4" /> مادة</button>
          </div>
          <div className="mt-3 space-y-3">
            {materials.map((item, index) => (
              <article key={item.id} data-testid={`row-model-material-${index}`} className="rounded-2xl border border-[#e5e5dc] bg-[#fffefa] p-3">
                <div className="grid gap-2 sm:grid-cols-[1.2fr_0.7fr_0.7fr_0.8fr_auto] sm:items-end">
                  <label className="text-xs font-bold text-[#707c73]">اسم المادة
                     <input value={item.name} onChange={(event) => {
                      const nextName = event.target.value;
                      const match = inventory.find((entry) => entry.name.trim().toLocaleLowerCase() === nextName.trim().toLocaleLowerCase());
                      if (!match) {
                        updateMaterial(item.id, {
                          name: nextName,
                          inventoryItemId: "",
                          ...(!item.manualPrice ? { unitPrice: "" } : {}),
                        });
                        return;
                      }
                      const matchedCost = costs.find((entry) => entry.inventoryItemId === match.id);
                      updateMaterial(item.id, {
                        name: match.name,
                        inventoryItemId: match.id,
                        unit: match.unit,
                        manualPrice: false,
                        unitPrice: matchedCost?.unitCost == null ? "" : String(matchedCost.unitCost),
                      });
                    }} list="model-inventory-names" maxLength={80} placeholder="مثال: خشب زان" data-testid={`input-material-name-${index}`} className="mt-1 h-12 w-full rounded-lg border border-[#e1e3da] bg-white px-2 text-sm text-[#304139]" />
                  </label>
                  <label className="text-xs font-bold text-[#707c73]">الكمية
                    <WesternNumericInput value={item.quantity} onChange={(event) => updateMaterial(item.id, { quantity: event.currentTarget.value })} min="0" step="any" data-testid={`input-material-quantity-${index}`} className="mt-1 h-12 w-full rounded-lg border border-[#e1e3da] bg-white px-2 text-sm tabular-nums" />
                  </label>
                  <label className="text-xs font-bold text-[#707c73]">الوحدة
                    <select value={item.unit} onChange={(event) => updateMaterial(item.id, { unit: event.target.value })} data-testid={`select-material-unit-${index}`} className="mt-1 h-12 w-full rounded-lg border border-[#e1e3da] bg-white px-2 text-sm">
                      {unitOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                    </select>
                  </label>
                  <label className="text-xs font-bold text-[#707c73]">سعر الوحدة · دج <span className="font-normal">(اختياري)</span>
                    <WesternNumericInput value={item.unitPrice} onChange={(event) => updateMaterial(item.id, { unitPrice: event.currentTarget.value, manualPrice: true })} min="0" step="any" placeholder="—" data-testid={`input-material-price-${index}`} className="mt-1 h-12 w-full rounded-lg border border-[#e1e3da] bg-white px-2 text-sm tabular-nums" />
                  </label>
                  <button type="button" aria-label="حذف المادة" data-testid={`button-remove-material-${index}`} onClick={() => setMaterials((current) => current.filter((entry) => entry.id !== item.id))} className="flex size-12 items-center justify-center rounded-lg text-[#a36b59] hover:bg-[#f7e9e4]"><Trash2 className="size-4" /></button>
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[#eeede5] pt-2.5">
                  <label className="flex min-h-9 items-center gap-2 text-xs font-semibold text-[#66736a]">
                    <input type="checkbox" checked={item.fixed} onChange={(event) => updateMaterial(item.id, { fixed: event.target.checked })} data-testid={`checkbox-material-fixed-${index}`} className="size-5 accent-[#39714c]" />
                    كمية ثابتة لا تتغير مع الطول
                  </label>
                  <label className="flex items-center gap-2 text-xs text-[#7c857d]">
                    <Layers3 className="size-4" />
                    مطابقة المخزون
                    <select value={item.inventoryItemId} onChange={(event) => {
                      const match = inventory.find((entry) => entry.id === event.target.value);
                      const matchedCost = match ? costs.find((entry) => entry.inventoryItemId === match.id) : null;
                      updateMaterial(item.id, {
                        inventoryItemId: event.target.value,
                        manualPrice: false,
                        unitPrice: matchedCost?.unitCost == null ? "" : String(matchedCost.unitCost),
                        ...(match ? { name: match.name, unit: match.unit } : {}),
                      });
                    }} data-testid={`select-material-inventory-${index}`} className="h-12 max-w-[180px] rounded-lg border border-[#e1e3da] bg-white px-2 text-xs text-[#48574e]">
                      <option value="">بدون ربط</option>{inventory.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
                    </select>
                  </label>
                </div>
              </article>
            ))}
          </div>
          <datalist id="model-inventory-names">{inventory.map((entry) => <option key={entry.id} value={entry.name} />)}</datalist>
        </section>

        <section aria-labelledby="labor-heading">
          <div><h4 id="labor-heading" className="font-extrabold">اليد العاملة</h4><p className="mt-1 text-xs text-[#7b857c]">القيمة لكل صالون، وتُحسب ضمن التقدير.</p></div>
          <div className="mt-3 grid gap-2 sm:grid-cols-3">
            {stageNames.map(({ key, label }) => (
              <label key={key} className="block rounded-xl border border-[#e6e5dc] bg-[#fffefa] p-3 text-xs font-bold text-[#707c73]">{label} · دج
                <WesternNumericInput value={labor[key]} onChange={(event) => {
                  const value = event.currentTarget.value;
                  setLabor((current) => ({ ...current, [key]: value }));
                }} min="0" step="any" data-testid={`input-labor-${key}`} className="mt-1.5 h-12 w-full rounded-lg border border-[#e1e3da] bg-white px-2 text-sm tabular-nums text-[#304139]" />
              </label>
            ))}
          </div>
        </section>

        <label className="block rounded-xl border border-[#e6e5dc] bg-[#fffefa] p-3 text-sm font-bold text-[#516159]">
          سعر البيع · دج <span className="font-normal text-[#7b857c]">(اختياري)</span>
          <WesternNumericInput
            value={salePrice}
            onChange={(event) => setSalePrice(event.currentTarget.value)}
            min="0"
            step="any"
            placeholder="اتركه فارغاً إن لم تحدد السعر"
            data-testid="input-variant-sale-price"
            className="mt-2 h-12 w-full rounded-lg border border-[#e1e3da] bg-white px-3 text-base tabular-nums text-[#304139]"
          />
        </label>

        <div data-testid="text-model-current-cost" className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#e8ede4] px-4 py-3">
          <div><p className="text-sm font-extrabold text-[#365645]">تكلفة الموديل الحالية</p><p className="mt-0.5 text-xs text-[#758078]">{hasMissingCost ? "المجموع تقديري للمواد المسعّرة فقط" : "مواد + يد عاملة"}</p></div>
          <strong className="text-xl tabular-nums text-[#244d39]">{money(currentCost)} <span className="text-xs">دج</span></strong>
        </div>
        {error ? <p role="alert" data-testid="status-model-form-error" className="rounded-lg bg-[#f8e8e2] px-3 py-2 text-sm font-semibold text-[#984d3a]">{error}</p> : null}
        <div className="flex flex-col-reverse gap-2 border-t border-[#e8e6dc] pt-4 sm:flex-row sm:justify-end">
          <button type="button" data-testid="button-cancel-model-form" onClick={onCancel} className="min-h-12 rounded-xl border border-[#dce0d8] px-5 text-sm font-bold text-[#65736a]">إلغاء</button>
          <button type="submit" disabled={busy} data-testid="button-save-model" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#1d5145] px-5 text-sm font-extrabold text-white disabled:opacity-60"><Save className="size-4" />{busy ? "جارٍ الحفظ…" : model && !copying ? "حفظ التعديلات" : "حفظ النوع"}</button>
        </div>
      </div>
    </form>
  );
}

function ModelCard({
  model,
  variantLabel,
  costs,
  inventory,
  stagePrices,
  onEdit,
  onCopy,
  onCalculate,
  onDelete,
  busy,
}: {
  model: QworxWorkshopModel;
  variantLabel: string;
  costs: QworxWorkshopMaterialCost[];
  inventory: Array<{ id: string; name: string; unit: string }>;
  stagePrices: Array<{ modelId?: string; stageKey: string; priceDzd: number }>;
  onEdit: () => void;
  onCopy: () => void;
  onCalculate: () => void;
  onDelete: () => void;
  busy: boolean;
}) {
  const normalized = normalizeSalonModel(model, inventory, costs);
  const pieces = normalized.pieces;
  const uses = normalized.materials;
  const labor = stagePrices.filter((price) => price.modelId === model.id).reduce((sum, price) => sum + n(price.priceDzd), 0) || n(model.laborCost);
  const cost = calculateSalonCost(uses, labor);
  const allPriced = cost.complete;
  const totalLength = pieces.reduce((sum, piece) => sum + n(piece.lengthCm), 0);
  return (
    <article data-testid={`card-workshop-model-${model.id}`} className="rounded-2xl border border-[#e0e1d8] bg-[#fbfaf5] p-4 transition hover:border-[#cbd6c8]">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[#e9eee5] text-[#467052]"><Sofa className="size-5" /></div>
          <div className="min-w-0">
            <h3 data-testid={`text-model-name-${model.id}`} className="truncate text-lg font-extrabold">{variantLabel}</h3>
            <p className="mt-1 text-xs text-[#758078]">{pieces.length} قطع</p>
          </div>
        </div>
        <div className="flex shrink-0 gap-1">
          <button type="button" data-testid={`button-calculate-model-${model.id}`} onClick={onCalculate} aria-label="حاسبة المقاسات لهذا الصالون" className="flex size-12 items-center justify-center rounded-xl text-[#557360] hover:bg-[#e7eee5]"><Ruler className="size-4" /></button>
          <button type="button" data-testid={`button-copy-model-${model.id}`} onClick={onCopy} aria-label="نسخ هذا النوع" className="flex size-12 items-center justify-center rounded-xl text-[#557360] hover:bg-[#e7eee5]"><Copy className="size-4" /></button>
          <button type="button" data-testid={`button-edit-model-${model.id}`} onClick={onEdit} aria-label="تعديل النموذج" className="flex size-12 items-center justify-center rounded-xl text-[#557360] hover:bg-[#e7eee5]"><Pencil className="size-4" /></button>
          <button type="button" data-testid={`button-delete-model-${model.id}`} onClick={onDelete} disabled={busy} aria-label="حذف النموذج" className="flex size-12 items-center justify-center rounded-xl text-[#a26350] hover:bg-[#f6e9e4] disabled:opacity-50"><Trash2 className="size-4" /></button>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-[#ecebe3] pt-3 text-xs text-[#707c73]">
        <span className="inline-flex items-center gap-1"><Ruler className="size-3.5" /> {niceNumber(totalLength)} سم إجمالي</span>
        <span className="inline-flex items-center gap-1"><Layers3 className="size-3.5" /> {uses.length} مواد</span>
        <span data-testid={`text-model-cost-${model.id}`} className="me-auto font-extrabold text-[#3b6549]">
          {model.salePrice != null && n(model.salePrice) > 0
            ? `سعر البيع ${money(n(model.salePrice))} دج`
            : allPriced
              ? `${money(cost.totalBefore)} دج تكلفة`
              : `مواد مسعّرة ${money(cost.materialCostBefore)} دج`}
        </span>
      </div>
    </article>
  );
}

function Calculator({
  salons,
  selectedSalonId,
  selectedModel,
  onSelectSalon,
  onSelectModel,
  costs,
  stagePrices,
  inventory,
  onSaveCurrentLength,
}: {
  salons: SalonVariantGroup<QworxWorkshopModel>[];
  selectedSalonId: string;
  selectedModel: QworxWorkshopModel | null;
  onSelectSalon: (id: string) => void;
  onSelectModel: (id: string) => void;
  costs: QworxWorkshopMaterialCost[];
  stagePrices: Array<{ modelId?: string; stageKey: string; basis?: string; priceDzd: number }>;
  inventory: Array<{ id: string; name: string; unit: string }>;
  onSaveCurrentLength: (
    model: QworxWorkshopModel,
    pieceId: string,
    lengthCm: number,
  ) => Promise<void>;
}) {
  const selectedSalon = salons.find((salon) => salon.id === selectedSalonId);
  const normalizedModel = selectedModel
    ? normalizeSalonModel(selectedModel, inventory, costs)
    : null;
  const pieces = normalizedModel?.pieces ?? [];
  const [lengths, setLengths] = useState<Record<string, string>>({});
  const [currentLengthDrafts, setCurrentLengthDrafts] = useState<Record<string, string>>({});
  const [currentSalePrice, setCurrentSalePrice] = useState("");
  const [currentLengthError, setCurrentLengthError] = useState("");
  const [savingPieceId, setSavingPieceId] = useState("");
  useEffect(() => {
    setLengths({});
    setCurrentLengthDrafts({});
    setCurrentSalePrice("");
    setCurrentLengthError("");
  }, [selectedModel?.id]);
  const scale = calculateSalonScale(pieces, lengths);
  const ratio = scale.ratio;
  const changePct = scale.percentChange;
  const currentLengthsSaved = pieces.every(
    (piece) => piece.lengthCm !== null && piece.lengthCm > 0,
  );
  const canCalculate = currentLengthsSaved && scale.valid;
  const materials = normalizedModel?.materials ?? [];
  const laborRows = stageNames.map(({ key, label }) => {
    const saved = stagePrices.find((entry) => entry.modelId === selectedModel?.id && entry.stageKey === key);
    const amount = key === "assembly" && !saved ? n(selectedModel?.laborCost) : n(saved?.priceDzd);
    return { key, label, amount };
  });
  const totalLaborBefore = laborRows.reduce((sum, item) => sum + item.amount, 0);
  const costResult = calculateSalonCost(materials, totalLaborBefore, ratio);
  const scaledMaterials = scaleSalonMaterials(materials, ratio);
  const missingMaterialPrices = materials.some((item) => item.unitPrice === null);
  const completePrice = canCalculate && costResult.complete;
  const proposedSalePrice =
    canCalculate && currentSalePrice.trim() && Number.isFinite(Number(currentSalePrice))
      ? Number(currentSalePrice) * ratio
      : null;

  const setLength = (id: string, value: string) => setLengths((current) => ({ ...current, [id]: value }));
  const saveCurrentLength = async (piece: SalonPiece) => {
    const value = Number((currentLengthDrafts[piece.id] ?? "").replace(",", "."));
    if (!selectedModel || !Number.isFinite(value) || value <= 0) {
      setCurrentLengthError("اكتب طولاً حالياً صحيحاً أكبر من صفر.");
      return;
    }
    setSavingPieceId(piece.id);
    setCurrentLengthError("");
    try {
      await onSaveCurrentLength(selectedModel, piece.id, value);
      setCurrentLengthDrafts((current) => ({ ...current, [piece.id]: "" }));
    } catch {
      setCurrentLengthError("تعذر حفظ الطول للموديل. حاول مرة أخرى.");
    } finally {
      setSavingPieceId("");
    }
  };

  return (
    <div data-testid="panel-length-calculator" className="overflow-hidden rounded-[1.75rem] border border-[#d9ded3] bg-[#fbfaf5] shadow-[0_12px_35px_rgba(43,65,54,0.05)]">
      <div className="grid gap-4 border-b border-[#e8e6dc] bg-[#f8f7f0] p-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end sm:px-5">
        <label className="block text-sm font-bold text-[#516159]">الصالون
          <div className="relative mt-2">
            <select value={selectedSalon?.id ?? ""} onChange={(event) => onSelectSalon(event.target.value)} data-testid="select-calculator-salon" className="h-12 w-full appearance-none rounded-xl border border-[#d8ddd3] bg-[#fffefa] px-3 pe-10 text-sm font-bold text-[#304139] outline-none focus:border-[#5d8b68]">
              {salons.map((salon) => <option key={salon.id} value={salon.id}>{salon.name}</option>)}
            </select>
            <ChevronDown className="pointer-events-none absolute end-3 top-1/2 size-4 -translate-y-1/2 text-[#78847b]" />
          </div>
        </label>
        <label className="block text-sm font-bold text-[#516159]">النوع
          <div className="relative mt-2">
            <select value={selectedModel?.id ?? ""} onChange={(event) => onSelectModel(event.target.value)} data-testid="select-calculator-variant" disabled={!selectedSalon?.variants.length} className="h-12 w-full appearance-none rounded-xl border border-[#d8ddd3] bg-[#fffefa] px-3 pe-10 text-sm font-bold text-[#304139] outline-none focus:border-[#5d8b68] disabled:opacity-60">
              {selectedSalon?.variants.map((model) => <option key={model.id} value={model.id}>{salonVariantLabel(model)}</option>)}
            </select>
            <ChevronDown className="pointer-events-none absolute end-3 top-1/2 size-4 -translate-y-1/2 text-[#78847b]" />
          </div>
        </label>
        {canCalculate ? (
          <div data-testid="text-calculator-change" className={`rounded-xl px-4 py-2.5 text-center ${changePct > 0.01 ? "bg-[#f4e7d8] text-[#875936]" : changePct < -0.01 ? "bg-[#e3eee2] text-[#356545]" : "bg-[#ecece4] text-[#59665e]"}`}>
            <p className="text-[10px] font-bold">التغيير في الطول الإجمالي</p>
            <strong className="mt-0.5 block text-lg tabular-nums">{changePct > 0 ? "+" : ""}{niceNumber(changePct)}%</strong>
          </div>
        ) : null}
      </div>
      <div className="border-b border-[#e8e6dc] bg-[#fbfaf5] px-4 py-3 sm:px-5">
        <label className="block max-w-sm text-sm font-bold text-[#516159]">
          سعر البيع الحالي · دج <span className="font-normal text-[#818b82]">(اختياري لاقتراح السعر الجديد)</span>
          <WesternNumericInput value={currentSalePrice} onChange={(event) => setCurrentSalePrice(event.currentTarget.value)} min="0" step="any" placeholder="اكتب السعر الحالي" data-testid="input-calculator-current-sale-price" className="mt-2 h-12 w-full rounded-xl border border-[#d8ddd3] bg-[#fffefa] px-3 text-base font-semibold tabular-nums text-[#293a33]" />
        </label>
      </div>

      {pieces.length ? (
        <div className="p-4 sm:p-5">
          <div className="flex items-center gap-2">
            <Ruler className="size-4 text-[#6b8069]" />
            <h3 className="font-extrabold">أطوال القطع</h3>
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {pieces.map((piece, index) => (
              <div
                key={piece.id}
                data-testid={`calculator-piece-${piece.id}`}
                className="min-w-0 rounded-xl border border-[#e6e5dc] bg-[#fffefa] p-3"
              >
                <p className="truncate text-sm font-extrabold">{piece.name}</p>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <div className="min-w-0">
                    {piece.lengthCm !== null && piece.lengthCm > 0 ? (
                      <p
                        data-testid={`text-current-length-${index}`}
                        className="flex min-h-12 items-center text-sm font-semibold text-[#516159]"
                      >
                        الطول الحالي: {niceNumber(piece.lengthCm)} سم
                      </p>
                    ) : (
                      <div className="space-y-2">
                        <label className="block text-xs font-bold text-[#516159]">
                          الطول الحالي · سم
                          <WesternNumericInput
                            value={currentLengthDrafts[piece.id] ?? ""}
                            onChange={(event) => {
                              const value = event.currentTarget.value;
                              setCurrentLengthDrafts((current) => ({
                                ...current,
                                [piece.id]: value,
                              }));
                            }}
                            min="1"
                            step="any"
                            emptyOnBlur
                            placeholder="اكتب الطول الحالي"
                            aria-label={`الطول الحالي للقطعة ${piece.name}`}
                            data-testid={`input-current-length-${index}`}
                            className="mt-1 h-12 w-full rounded-lg border border-[#dfe2d8] bg-white px-3 text-base font-bold tabular-nums"
                          />
                        </label>
                        <button
                          type="button"
                          data-testid={`button-save-current-length-${index}`}
                          onClick={() => void saveCurrentLength(piece)}
                          disabled={savingPieceId !== ""}
                          className="min-h-12 w-full rounded-lg bg-[#e3eee2] px-3 text-xs font-extrabold text-[#315c49] disabled:opacity-60"
                        >
                          {savingPieceId === piece.id ? "جارٍ الحفظ…" : "احفظ كطول للموديل"}
                        </button>
                      </div>
                    )}
                  </div>
                  <label className="block min-w-0 text-xs font-bold text-[#516159]">
                    الطول الجديد · سم
                    <WesternNumericInput
                      value={lengths[piece.id] ?? ""}
                      onChange={(event) => setLength(piece.id, event.currentTarget.value)}
                      min="1"
                      step="any"
                      emptyOnBlur
                      placeholder="اكتب الطول الجديد"
                      aria-label={`الطول الجديد للقطعة ${piece.name}`}
                      data-testid={`input-calculator-length-${index}`}
                      className="mt-1 h-12 w-full rounded-lg border border-[#dfe2d8] bg-white px-3 text-base font-bold tabular-nums"
                    />
                  </label>
                </div>
              </div>
            ))}
          </div>
          {currentLengthError ? (
            <p role="alert" data-testid="status-calculator-current-length-error" className="mt-3 rounded-xl bg-[#f7eadf] px-3 py-2 text-xs text-[#875936]">
              {currentLengthError}
            </p>
          ) : null}
          {!currentLengthsSaved ? (
            <p data-testid="status-calculator-missing-current-lengths" className="mt-3 rounded-xl bg-[#f7eadf] px-3 py-2 text-xs text-[#875936]">
              سجّل الأطوال الحالية الناقصة واحفظها للموديل قبل عرض النتائج.
            </p>
          ) : null}
          {!scale.hasNewLengths ? (
            <p data-testid="status-calculator-enter-new-length" className="mt-3 rounded-xl bg-[#f7eadf] px-3 py-2 text-xs text-[#875936]">
              اكتب الطول الجديد لقطعة واحدة على الأقل
            </p>
          ) : null}
          {scale.hasNewLengths && !scale.valid ? (
            <p data-testid="status-calculator-invalid-lengths" className="mt-3 rounded-xl bg-[#f7eadf] px-3 py-2 text-xs text-[#875936]">
              اكتب طولاً جديداً صحيحاً أكبر من صفر.
            </p>
          ) : null}

          {canCalculate ? (
          <>
          <div className="mt-5 grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
            <section aria-labelledby="calculator-materials-heading" className="rounded-2xl border border-[#e6e5dc] bg-[#f8f7f1] p-3.5">
              <div className="flex items-center justify-between gap-2">
                <h3 id="calculator-materials-heading" className="font-extrabold">استهلاك المواد</h3>
                <span className="text-[11px] text-[#79847b]">حسب نسبة الطول {niceNumber(ratio)}×</span>
              </div>
              {materials.length ? (
                <div className="mt-2 divide-y divide-[#e8e7df]">
                  {scaledMaterials.map((item) => {
                    const priced = item.unitPrice !== null;
                    return (
                      <div key={item.key} data-testid={`row-calculator-material-${item.key}`} className="flex items-center justify-between gap-3 py-3">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold">{item.label}</p>
                          <p className="mt-0.5 text-xs text-[#7a857d]">{item.fixed ? "ثابت" : "يتغير مع الطول"}{priced ? ` · ${money(item.unitPrice!)} دج / ${labelUnit(item.unit)}` : " · بلا سعر مسجل"}</p>
                        </div>
                        <div className="shrink-0 text-end">
                          <p className="text-sm font-extrabold tabular-nums">{niceNumber(item.quantity)} <span className="font-medium text-[#7b857c]">→</span> {niceNumber(item.nextQuantity)} <span className="text-xs font-medium">{labelUnit(item.unit)}</span></p>
                          {item.costChange !== null ? <p className={`mt-0.5 text-xs font-bold tabular-nums ${item.costChange > 0.01 ? "text-[#945c3a]" : item.costChange < -0.01 ? "text-[#477052]" : "text-[#7b857c]"}`}>فرق التكلفة {item.costChange > 0 ? "+" : ""}{money(item.costChange)} دج</p> : <p className="mt-0.5 text-xs text-[#879087]">الكمية فقط</p>}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : <p data-testid="empty-calculator-materials" className="mt-3 rounded-xl bg-white px-3 py-4 text-sm text-[#78837a]">ما فيه مواد مسجلة لهذا الموديل.</p>}
            </section>

            <section aria-labelledby="calculator-labor-heading" className="rounded-2xl border border-[#e6e5dc] bg-[#f8f7f1] p-3.5">
              <h3 id="calculator-labor-heading" className="font-extrabold">اليد العاملة</h3>
              <div className="mt-2 divide-y divide-[#e8e7df]">
                {laborRows.map((row) => (
                  <div key={row.key} data-testid={`row-calculator-labor-${row.key}`} className="flex items-center justify-between gap-2 py-3">
                    <span className="text-sm font-semibold text-[#67746b]">{row.label}</span>
                    <span className="text-sm font-extrabold tabular-nums">{money(row.amount)} <span className="text-[#7b857c]">→</span> {money(row.amount * ratio)} <span className="text-xs font-medium">دج</span></span>
                  </div>
                ))}
              </div>
            </section>
          </div>

          <div data-testid="calculator-result" className="mt-4 flex flex-col gap-3 rounded-2xl bg-[#1d5145] px-4 py-4 text-[#f5f3e9] sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <div>
              <p className="text-sm font-extrabold">التكلفة والسعر بعد تغيير الأطوال</p>
              <p className="mt-1 text-xs leading-5 text-[#d6e1d4]">{completePrice ? "يشمل أسعار المواد المسجلة واليد العاملة." : "الكمّيات محسوبة. أضف أسعار المواد الناقصة لرؤية تكلفة كاملة."}</p>
            </div>
            <div className="text-start sm:text-end">
              {completePrice ? (
                <>
                  <p className="text-[11px] text-[#d6e1d4]">التكلفة الحالية <span className="font-bold tabular-nums">{money(costResult.totalBefore)} دج</span></p>
                  <p className="mt-1 text-[11px] text-[#d6e1d4]">التكلفة الجديدة</p>
                  <strong data-testid="text-calculator-new-cost" className="block text-2xl tabular-nums">{money(costResult.totalAfter)} <span className="text-sm">دج</span></strong>
                </>
              ) : (
                <strong data-testid="text-calculator-new-cost" className="block text-sm font-bold text-[#e1e8dc]">التكلفة الكاملة غير متاحة</strong>
              )}
              {proposedSalePrice !== null ? (
                <p data-testid="text-calculator-new-sale-price" className="mt-2 text-sm font-bold">سعر البيع المقترح: {money(proposedSalePrice)} دج</p>
              ) : null}
            </div>
          </div>
          {missingMaterialPrices ? <p data-testid="status-missing-prices" className="mt-3 text-xs leading-5 text-[#79837a]">الأسعار الناقصة لا تمنع استخدام الحاسبة؛ كل الكميات تظهر بدون تخمين تكلفة إجمالية.</p> : null}
          </>
          ) : null}
        </div>
      ) : (
        <div data-testid="empty-calculator-pieces" className="p-6 text-sm text-[#778279]">أضف أطوال القطع إلى هذا الموديل لتشغيل المقارنة.</div>
      )}
    </div>
  );
}
