import { createFileRoute, Link, Navigate, useNavigate } from "@tanstack/react-router";
import {
  ArrowRight,
  Check,
  ClipboardList,
  Copy,
  Pencil,
  Plus,
  Scissors,
  Trash2,
  UsersRound,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useState, type FormEvent } from "react";

import { QworxBottomNav } from "@/components/QworxBottomNav";
import { WesternNumericInput } from "@/components/WesternNumericInput";
import { WorkshopQrScanner } from "@/components/WorkshopQrScanner";
import { useI18n } from "@/lib/i18n";
import { useQworxState, type QworxSewingModel, type QworxSewingOrder } from "@/lib/qworx";

type SewingTab = "orders" | "models" | "team" | "week";

export const Route = createFileRoute("/sewing")({
  validateSearch: (search: Record<string, unknown>): { tab: SewingTab } => ({
    tab:
      search["tab"] === "models" || search["tab"] === "team" || search["tab"] === "week"
        ? search["tab"]
        : "orders",
  }),
  head: () => ({
    meta: [
      { title: "إدارة ورشة الخياطة — Qworx" },
      { name: "description", content: "كتالوج المقاسات ومراحل الإنتاج والعمال والجدول الأسبوعي." },
    ],
  }),
  component: SewingWorkshop,
});

const stages = [
  { id: "cutting", label: "التفصيل", worker: "الفصّال" },
  { id: "padding", label: "التبناج / البلاّكاج", worker: "عامل التبناج" },
  { id: "sewing", label: "الخياطة", worker: "الخياط" },
] as const;

const stageTitle = (stage: string) =>
  stages.find((item) => item.id === stage)?.label ??
  (stage === "completed" ? "جاهز للاستلام" : stage);
const fieldClass = "mt-1 h-11 w-full rounded-xl border border-border bg-background px-3 text-sm";
const numberLabel = (value: string | number) =>
  new Intl.NumberFormat("ar-DZ-u-nu-latn", { maximumFractionDigits: 2 }).format(Number(value) || 0);
const dateLabel = (value?: string | null) =>
  value
    ? new Intl.DateTimeFormat("ar-DZ-u-nu-latn", {
        dateStyle: "medium",
        timeZone: "Africa/Algiers",
      }).format(new Date(`${value}T12:00:00Z`))
    : "غير محدد";

function SewingWorkshop() {
  const { dir } = useI18n();
  const navigate = useNavigate();
  const { tab: activeTab } = Route.useSearch();
  const { state, action, isLoading, isError, refetch } = useQworxState();
  const [modelName, setModelName] = useState("");
  const [modelShape, setModelShape] = useState("");
  const [modelDimensions, setModelDimensions] = useState("");
  const [modelFabricLength, setModelFabricLength] = useState("");
  const [modelPadding, setModelPadding] = useState(false);
  const [editingModelId, setEditingModelId] = useState("");
  const [partnerCode, setPartnerCode] = useState("");
  const [inviteRoles, setInviteRoles] = useState<string[]>(["cutting", "sewing"]);
  const [invite, setInvite] = useState("");
  const [selectedModel, setSelectedModel] = useState("");
  const [selectedPartner, setSelectedPartner] = useState("");
  const [selectedSewingWorkshop, setSelectedSewingWorkshop] = useState("");
  const [orderTitle, setOrderTitle] = useState("");
  const [orderQuantity, setOrderQuantity] = useState("1");
  const [orderDimensions, setOrderDimensions] = useState("");
  const [orderShape, setOrderShape] = useState("");
  const [orderNotes, setOrderNotes] = useState("");
  const [deliveryDate, setDeliveryDate] = useState("");
  const [receiptLengths, setReceiptLengths] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  const isSewingOwner = state?.profile?.role === "sewing";
  const isWorkshopCustomer = state?.profile?.role === "workshopOwner";
  const models = state?.sewingModels ?? [];
  const orders = state?.sewingOrders ?? [];
  const partners = state?.sewingPartners ?? [];
  const targetSewingWorkshopId =
    selectedSewingWorkshop ||
    (isWorkshopCustomer && partners.length === 1
      ? (partners[0]?.workshopId ?? "")
      : "");
  const availableModels = models.filter(
    (model) => !isWorkshopCustomer || model.workshopId === targetSewingWorkshopId,
  );
  const workers = (state?.relations ?? []).flatMap((entry) =>
    entry.profile ? [{ profile: entry.profile, membership: entry.membership }] : [],
  );
  const weeklyEntries = state?.sewingWeeklyEntries ?? [];
  const weeklyTotal = weeklyEntries.reduce((sum, entry) => sum + Number(entry.quantity || 0), 0);

  if (isLoading && !state?.profile) {
    return (
      <main dir={dir} className="mx-auto min-h-dvh max-w-2xl space-y-3 p-5">
        <div className="h-28 animate-pulse rounded-2xl bg-surface" />
        <div className="h-64 animate-pulse rounded-2xl bg-surface" />
      </main>
    );
  }
  if (!isLoading && !isSewingOwner && !isWorkshopCustomer)
    return <Navigate to="/profile" replace />;

  const runAction = async (actionName: string, data: Record<string, unknown>, success: string) => {
    setError("");
    setMessage("");
    try {
      await action.mutateAsync({
        data: { action: actionName as never, data } as never,
      });
      setMessage(success);
      return true;
    } catch {
      setError("تعذر حفظ التغيير. تحقق من البيانات والربط ثم أعد المحاولة.");
      return false;
    }
  };

  const saveModel = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const saved = await runAction(
      "saveSewingModel",
      {
        ...(editingModelId ? { modelId: editingModelId } : {}),
        name: modelName,
        shape: modelShape,
        dimensions: modelDimensions,
        fabricLengthMeters: Number(modelFabricLength || 0),
        requiresPadding: modelPadding,
      },
      "تم حفظ المقاس في كتالوج ورشة الخياطة.",
    );
    if (saved) {
      setModelName("");
      setModelShape("");
      setModelDimensions("");
      setModelFabricLength("");
      setModelPadding(false);
      setEditingModelId("");
    }
  };

  const linkPartner = async () => {
    if (
      await runAction("linkSewingWorkshop", { publicCode: partnerCode }, "تم ربط الورشة بنجاح.")
    ) {
      setPartnerCode("");
    }
  };

  const createInvite = async () => {
    setError("");
    setMessage("");
    try {
      const response = await action.mutateAsync({
        data: { action: "createInvite", data: { sewingRoles: inviteRoles } } as never,
      });
      const token = response.result?.["token"];
      if (typeof token !== "string") throw new Error("Missing invite token");
      setInvite(`${window.location.origin}/artisan/join?token=${token}`);
      setMessage("تم إنشاء دعوة العامل.");
    } catch {
      setError("تعذر إنشاء الدعوة. اختر دوراً واحداً على الأقل وحاول مجدداً.");
    }
  };

  const createOrder = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const model = availableModels.find((item) => item.id === selectedModel);
    const parsedQuantity = Number(orderQuantity);
    const effectiveQuantity =
      Number.isFinite(parsedQuantity) && parsedQuantity > 0 ? parsedQuantity : 1;
    const saved = await runAction(
      "createSewingOrder",
      {
        ...(isWorkshopCustomer && targetSewingWorkshopId
          ? { sewingWorkshopId: targetSewingWorkshopId }
          : {}),
        ...(selectedPartner ? { partnerWorkshopId: selectedPartner } : {}),
        ...(selectedModel ? { modelId: selectedModel } : {}),
        title: orderTitle,
        modelName: model?.name ?? orderTitle,
        shape: orderShape || model?.shape || "",
        dimensions: orderDimensions || model?.dimensions || "",
        quantity: orderQuantity,
        requiresPadding: model?.requiresPadding ?? false,
        fabricLengthMeters:
          Number(model?.fabricLengthMeters ?? 0) * effectiveQuantity,
        notes: orderNotes,
        deliveryDate: deliveryDate || null,
      },
      "تم تسجيل طلبية الخياطة وفتح مرحلة التفصيل.",
    );
    if (saved) {
      setSelectedModel("");
      setOrderTitle("");
      setOrderQuantity("1");
      setOrderDimensions("");
      setOrderShape("");
      setOrderNotes("");
      setDeliveryDate("");
    }
  };

  const confirmReceipt = async (order: QworxSewingOrder) => {
    await runAction(
      "confirmSewingReceipt",
      {
        orderId: order.id,
        receivedFabricLengthMeters: Number(receiptLengths[order.id] ?? order.fabricLengthMeters),
      },
      "تم تأكيد استلام القماش.",
    );
  };

  const acceptOrder = async (orderId: string) => {
    await runAction(
      "acceptSewingOrder",
      { orderId },
      "تم قبول الطلب. سيظهر للفصّال عند جاهزية القماش.",
    );
  };

  const rejectOrder = async (orderId: string) => {
    const reason = window.prompt("سبب الرفض (اختياري):") ?? "";
    await runAction(
      "rejectSewingOrder",
      { orderId, reason },
      "تم رفض الطلب وإبلاغ الورشة المرسلة.",
    );
  };

  const togglePermission = async (workerId: string, canConfirmReceipt: boolean) => {
    await runAction(
      "setSewingWorkerPermissions",
      { workerId, canConfirmReceipt },
      canConfirmReceipt ? "مُنح العامل صلاحية تأكيد الاستلام." : "أُلغيت صلاحية تأكيد الاستلام.",
    );
  };

  const toggleWorkerRole = async (workerId: string, currentRoles: string[], role: string) => {
    const sewingRoles = currentRoles.includes(role)
      ? currentRoles.filter((item) => item !== role)
      : [...currentRoles, role];
    await runAction("setSewingWorkerRoles", { workerId, sewingRoles }, "تم تحديث أدوار العامل.");
  };

  const toggleInviteRole = (role: string) =>
    setInviteRoles((current) =>
      current.includes(role) ? current.filter((item) => item !== role) : [...current, role],
    );

  return (
    <div dir={dir} className="min-h-dvh bg-background pb-24">
      <main className="mx-auto max-w-2xl space-y-4 px-4 pb-8 pt-4 sm:px-6">
        <Link
          to={isWorkshopCustomer ? "/management/orders" : "/profile"}
          className="inline-flex items-center gap-2 text-xs font-semibold text-muted-foreground"
        >
          <ArrowRight className="size-4 rtl:rotate-180" />{" "}
          {isWorkshopCustomer ? "طلبات الورشة" : "الملف الشخصي"}
        </Link>
        <header className="flex items-start gap-3 rounded-2xl bg-[#FFF7ED] p-4">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-white text-primary">
            <Scissors className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-bold text-primary">
              {isWorkshopCustomer ? "تنسيق التوريد" : "مساحة الإنتاج"}
            </p>
            <h1 className="mt-1 text-xl font-extrabold">
              {isWorkshopCustomer ? "طلب خياطة" : "إدارة ورشة الخياطة"}
            </h1>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              {isWorkshopCustomer
                ? "اختر موديل ورشة خياطة مرتبطة وأرسل طلبك مباشرة لمتابعة مراحل الإنجاز."
                : "كتالوج المقاسات، مراحل العمل، العمال والجدول الأسبوعي — دون إدارة مخزون."}
            </p>
          </div>
        </header>

        {isSewingOwner && state?.workshop?.publicCode ? (
          <section className="flex items-center gap-3 rounded-2xl border border-border bg-card p-3">
            <div className="rounded-lg bg-white p-2">
              <QRCodeSVG value={state.workshop.publicCode} size={64} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[10px] text-muted-foreground">معرّف ورشة الخياطة</p>
              <p dir="ltr" className="mt-1 font-mono text-sm font-extrabold tracking-wide">
                {state.workshop.publicCode}
              </p>
              <p className="mt-1 text-[10px] text-muted-foreground">
                شاركه لربط ورشة تنجيد وإرسال طلبات الخياطة.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard.writeText(state.workshop!.publicCode!).then(() => {
                  setCopied(true);
                  window.setTimeout(() => setCopied(false), 1800);
                });
              }}
              className="flex min-h-10 shrink-0 items-center gap-1.5 rounded-lg border border-border px-2.5 text-[11px] font-bold"
            >
              {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
              {copied ? "تم النسخ" : "نسخ"}
            </button>
          </section>
        ) : null}

        {isSewingOwner ? (
          <nav
            className="flex gap-1 overflow-x-auto rounded-xl bg-surface p-1"
            aria-label="أقسام ورشة الخياطة"
          >
            {[
              ["orders", "الطلبيات"],
              ["models", "كتالوج المقاسات"],
              ["team", "العمال والربط"],
              ["week", "الجدول الأسبوعي"],
            ].map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => void navigate({ to: "/sewing", search: { tab: id as SewingTab } })}
                aria-pressed={activeTab === id}
                className={`shrink-0 rounded-lg px-3 py-2.5 text-[11px] font-bold ${activeTab === id ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"}`}
              >
                {label}
              </button>
            ))}
          </nav>
        ) : null}

        {isSewingOwner ? (
          <section className="grid grid-cols-2 gap-2">
            <Link
              to="/management/work-settings"
              className="flex min-h-14 items-center justify-between gap-2 rounded-xl border border-border bg-card p-3 text-xs font-bold"
            >
              إعداد مراحل العمل والأجور
              <ArrowRight className="size-4 shrink-0 rtl:rotate-180" />
            </Link>
            <Link
              to="/management/workers"
              className="flex min-h-14 items-center justify-between gap-2 rounded-xl border border-border bg-card p-3 text-xs font-bold"
            >
              تسجيل العمل وتسوية الأجور
              <ArrowRight className="size-4 shrink-0 rtl:rotate-180" />
            </Link>
          </section>
        ) : null}

        {message ? (
          <p
            role="status"
            className="rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800"
          >
            {message}
          </p>
        ) : null}
        {error ? (
          <p
            role="alert"
            className="rounded-xl bg-destructive/10 px-3 py-2 text-xs text-destructive"
          >
            {error}
          </p>
        ) : null}
        {isError ? (
          <section className="rounded-2xl border border-border bg-card p-5 text-center">
            <p className="text-sm font-bold">تعذر تحميل بيانات ورشة الخياطة.</p>
            <button
              type="button"
              onClick={() => void refetch()}
              className="mt-3 rounded-lg border px-4 py-2 text-xs font-bold"
            >
              إعادة المحاولة
            </button>
          </section>
        ) : null}

        {isSewingOwner && activeTab === "models" ? (
          <section className="space-y-3">
            <form
              onSubmit={(event) => void saveModel(event)}
              className="space-y-3 rounded-2xl border border-border bg-card p-4"
            >
              <h2 className="text-sm font-extrabold">
                {editingModelId ? "تعديل مقاس موديل" : "إضافة مقاس موديل"}
              </h2>
              <input
                value={modelName}
                onChange={(event) => setModelName(event.target.value)}
                required
                maxLength={120}
                placeholder="اسم الموديل أو الصالون"
                className={fieldClass}
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  value={modelShape}
                  onChange={(event) => setModelShape(event.target.value)}
                  maxLength={80}
                  placeholder="الشكل أو التركيبة"
                  className={fieldClass}
                />
                <input
                  value={modelDimensions}
                  onChange={(event) => setModelDimensions(event.target.value)}
                  maxLength={120}
                  placeholder="المقاسات"
                  className={fieldClass}
                />
              </div>
              <label className="block text-xs font-semibold text-muted-foreground">
                طول القماش للموديل (متر)
                <WesternNumericInput
                  value={modelFabricLength}
                  onChange={(event) => setModelFabricLength(event.target.value)}
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  className={fieldClass}
                />
              </label>
              <label className="flex items-center gap-2 rounded-xl bg-surface px-3 py-3 text-xs font-semibold">
                <input
                  type="checkbox"
                  checked={modelPadding}
                  onChange={(event) => setModelPadding(event.target.checked)}
                />
                يتطلب مرحلة تبناج / بلاّكاج
              </label>
              <button
                disabled={action.isPending}
                className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-bold text-primary-foreground disabled:opacity-50"
              >
                {editingModelId ? <Check className="size-4" /> : <Plus className="size-4" />}
                {editingModelId ? "حفظ التعديل" : "حفظ في الكتالوج"}
              </button>
            </form>
            {models.length ? (
              models.map((model) => (
                <ModelItem
                  key={model.id}
                  model={model}
                  onEdit={() => {
                    setEditingModelId(model.id);
                    setModelName(model.name);
                    setModelShape(model.shape);
                    setModelDimensions(model.dimensions);
                    setModelFabricLength(model.fabricLengthMeters);
                    setModelPadding(model.requiresPadding);
                  }}
                  onDelete={() =>
                    void runAction("deleteSewingModel", { modelId: model.id }, "تم حذف المقاس.")
                  }
                />
              ))
            ) : (
              <Empty label="لم تضف مقاسات للكتالوج بعد." />
            )}
          </section>
        ) : null}

        {isSewingOwner && activeTab === "team" ? (
          <section className="space-y-4">
            <div className="space-y-3 rounded-2xl border border-border bg-card p-4">
              <h2 className="text-sm font-extrabold">ربط ورشة تنجيد</h2>
              <p className="text-xs leading-5 text-muted-foreground">
                أدخل معرّف الورشة أو امسح رمزها. بعد الربط يمكن إرسال طلبية خياطة مباشرة.
              </p>
              <input
                value={partnerCode}
                onChange={(event) => setPartnerCode(event.target.value)}
                placeholder="WRK-XXXXXXXXXX"
                dir="ltr"
                className={fieldClass}
              />
              <div className="flex flex-wrap items-center gap-2">
                <WorkshopQrScanner onScan={setPartnerCode} />
                <button
                  type="button"
                  onClick={() => void linkPartner()}
                  disabled={!partnerCode.trim() || action.isPending}
                  className="min-h-10 rounded-xl bg-primary px-4 text-xs font-bold text-primary-foreground disabled:opacity-50"
                >
                  ربط الورشة
                </button>
              </div>
              {partners.map((partner) => (
                <div
                  key={partner.workshopId}
                  className="flex items-center justify-between rounded-xl bg-surface px-3 py-2.5 text-xs"
                >
                  <span className="font-bold">{partner.name}</span>
                  <span className="text-muted-foreground">
                    {partner.city || partner.publicCode}
                  </span>
                </div>
              ))}
              {!partners.length ? (
                <p className="text-xs text-muted-foreground">لا توجد ورش تنجيد مرتبطة بعد.</p>
              ) : null}
            </div>

            <div className="space-y-3 rounded-2xl border border-border bg-card p-4">
              <h2 className="text-sm font-extrabold">دعوة عامل خياطة عبر QR</h2>
              <p className="text-xs text-muted-foreground">
                حدّد دور العامل أو أكثر؛ ستُعرض له المراحل المناسبة فقط.
              </p>
              <div className="grid grid-cols-3 gap-2">
                {stages.map((stage) => (
                  <label
                    key={stage.id}
                    className="flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-border px-2 text-[10px] font-semibold"
                  >
                    <input
                      type="checkbox"
                      checked={inviteRoles.includes(stage.id)}
                      onChange={() => toggleInviteRole(stage.id)}
                    />
                    {stage.worker}
                  </label>
                ))}
              </div>
              <button
                type="button"
                onClick={() => void createInvite()}
                disabled={!inviteRoles.length || action.isPending}
                className="min-h-11 w-full rounded-xl bg-foreground text-sm font-bold text-background disabled:opacity-50"
              >
                إنشاء دعوة عامل
              </button>
              {invite ? (
                <div className="grid justify-items-center gap-3 rounded-xl bg-surface p-4">
                  <QRCodeSVG value={invite} size={144} />
                  <p dir="ltr" className="break-all text-center text-[10px] font-semibold">
                    {invite}
                  </p>
                </div>
              ) : null}
            </div>

            <div className="space-y-3 rounded-2xl border border-border bg-card p-4">
              <h2 className="text-sm font-extrabold">العمال المرتبطون</h2>
              {workers.length ? (
                workers.map(({ profile, membership }) => (
                  <article
                    key={profile.id}
                    className="flex items-center gap-3 rounded-xl bg-surface p-3"
                  >
                    <UsersRound className="size-4 shrink-0 self-start text-primary" />
                    <div className="min-w-0 flex-1 space-y-2">
                      <p className="truncate text-xs font-bold">{profile.name}</p>
                      <div className="flex flex-wrap gap-x-3 gap-y-1.5">
                        {stages.map((stage) => (
                          <label
                            key={stage.id}
                            className="flex items-center gap-1 text-[9px] text-muted-foreground"
                          >
                            <input
                              type="checkbox"
                              checked={(membership.sewingRoles ?? []).includes(stage.id)}
                              disabled={action.isPending}
                              onChange={() =>
                                void toggleWorkerRole(
                                  profile.id,
                                  membership.sewingRoles ?? [],
                                  stage.id,
                                )
                              }
                            />
                            {stage.worker}
                          </label>
                        ))}
                      </div>
                    </div>
                    <label className="flex max-w-28 items-center gap-1.5 text-[9px] leading-4 text-muted-foreground">
                      <input
                        type="checkbox"
                        checked={membership.canConfirmSewingReceipt ?? false}
                        onChange={(event) =>
                          void togglePermission(profile.id, event.target.checked)
                        }
                      />
                      تأكيد الاستلام
                    </label>
                  </article>
                ))
              ) : (
                <Empty label="اربط العمال بدعوة QR لتحديد أدوارهم." />
              )}
            </div>
          </section>
        ) : null}

        {(isSewingOwner || isWorkshopCustomer) && activeTab === "orders" ? (
          <section className="space-y-3">
            <form
              onSubmit={(event) => void createOrder(event)}
              className="space-y-3 rounded-2xl border border-border bg-card p-4"
            >
              <h2 className="text-sm font-extrabold">
                {isWorkshopCustomer ? "إرسال طلب إلى ورشة الخياطة" : "طلبية خياطة جديدة"}
              </h2>
              {isSewingOwner ? (
                <label className="block text-xs font-semibold text-muted-foreground">
                  الورشة المرتبطة
                  <select
                    value={selectedPartner}
                    onChange={(event) => setSelectedPartner(event.target.value)}
                    className={fieldClass}
                  >
                    <option value="">طلبية داخلية للورشة</option>
                    {partners.map((partner) => (
                      <option key={partner.workshopId} value={partner.workshopId}>
                        {partner.name}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}
              {isWorkshopCustomer ? (
                <label className="block text-xs font-semibold text-muted-foreground">
                  ورشة الخياطة المستلمة
                  <select
                    required
                    value={targetSewingWorkshopId}
                    onChange={(event) => {
                      setSelectedSewingWorkshop(event.target.value);
                      setSelectedModel("");
                    }}
                    className={fieldClass}
                  >
                    <option value="">اختر الورشة المرتبطة</option>
                    {partners.map((partner) => (
                      <option key={partner.workshopId} value={partner.workshopId}>
                        {partner.name}
                      </option>
                    ))}
                  </select>
                  {!partners.length ? (
                    <span className="mt-1 block font-normal">
                      اربط ورشة خياطة من ملفك قبل إرسال الطلب.
                    </span>
                  ) : null}
                </label>
              ) : null}
              <label className="block text-xs font-semibold text-muted-foreground">
                موديل محفوظ (اختياري)
                <select
                  value={selectedModel}
                  onChange={(event) => {
                    const id = event.target.value;
                    setSelectedModel(id);
                    const model = availableModels.find((item) => item.id === id);
                    if (model) {
                      setOrderTitle(model.name);
                      setOrderShape(model.shape);
                      setOrderDimensions(model.dimensions);
                      if (isWorkshopCustomer) {
                        setSelectedSewingWorkshop(model.workshopId);
                      }
                    }
                  }}
                  disabled={isWorkshopCustomer && !targetSewingWorkshopId}
                  className={fieldClass}
                >
                  <option value="">بدون موديل — اكتب التفاصيل بحرية</option>
                  {availableModels.map((model) => (
                    <option key={model.id} value={model.id}>
                      {model.name} · {model.shape}
                      {isWorkshopCustomer ? ` · ${model.workshopName ?? "ورشة خياطة"}` : ""}
                    </option>
                  ))}
                </select>
              </label>
              <input
                value={orderTitle}
                onChange={(event) => setOrderTitle(event.target.value)}
                maxLength={140}
                placeholder="اسم أو وصف قصير للطلبية (اختياري)"
                className={fieldClass}
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  value={orderShape}
                  onChange={(event) => setOrderShape(event.target.value)}
                  placeholder="الشكل (اختياري)"
                  className={fieldClass}
                />
                <input
                  value={orderDimensions}
                  onChange={(event) => setOrderDimensions(event.target.value)}
                  placeholder="المقاسات (اختياري)"
                  className={fieldClass}
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <label className="text-xs font-semibold text-muted-foreground">
                  الكمية (اختياري، الافتراضي 1)
                  <WesternNumericInput
                    value={orderQuantity}
                    onChange={(event) => setOrderQuantity(event.target.value)}
                    type="number"
                    min="0"
                    step="0.01"
                    className={fieldClass}
                  />
                </label>
                <label className="text-xs font-semibold text-muted-foreground">
                  موعد التسليم (اختياري)
                  <input
                    value={deliveryDate}
                    onChange={(event) => setDeliveryDate(event.target.value)}
                    type="date"
                    className={fieldClass}
                  />
                </label>
              </div>
              <textarea
                value={orderNotes}
                onChange={(event) => setOrderNotes(event.target.value)}
                maxLength={500}
                rows={3}
                placeholder="اكتب وصف الطلب أو ملاحظات مباشرة للورشة (اختياري)"
                className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm"
              />
              {isSewingOwner ? (
                <p className="rounded-xl bg-surface px-3 py-2 text-[10px] leading-5 text-muted-foreground">
                  لا توجد إدارة مخزون هنا. طول القماش التقديري في الكتالوج مرجع للعمل فقط.
                </p>
              ) : null}
              <button
                disabled={action.isPending || (isWorkshopCustomer && !targetSewingWorkshopId)}
                className="min-h-11 w-full rounded-xl bg-primary text-sm font-bold text-primary-foreground disabled:opacity-50"
              >
                {isWorkshopCustomer ? "إرسال الطلبية" : "فتح مرحلة التفصيل"}
              </button>
            </form>
            {orders.length ? (
              orders.map((order) => (
                <SewingOrderCard
                  key={order.id}
                  order={order}
                  receiptValue={receiptLengths[order.id] ?? order.fabricLengthMeters}
                  onReceiptChange={(value) =>
                    setReceiptLengths((current) => ({ ...current, [order.id]: value }))
                  }
                  onConfirmReceipt={() => void confirmReceipt(order)}
                  onAccept={() => void acceptOrder(order.id)}
                  onReject={() => void rejectOrder(order.id)}
                  isOwner={isSewingOwner}
                  currentUserId={state?.profile?.id ?? ""}
                  canConfirmReceipt={
                    isSewingOwner ||
                    (state?.relations ?? []).some(
                      (relation) =>
                        relation.workshop?.id === order.workshopId &&
                        relation.membership.canConfirmSewingReceipt,
                    )
                  }
                  onClaim={() =>
                    void runAction("claimSewingStage", { orderId: order.id }, "حُجزت المرحلة لك.")
                  }
                  onComplete={() =>
                    void runAction(
                      "completeSewingStage",
                      { orderId: order.id },
                      "سُجل إنجاز المرحلة.",
                    )
                  }
                  disabled={action.isPending}
                />
              ))
            ) : (
              <Empty label="لا توجد طلبيات خياطة بعد." />
            )}
          </section>
        ) : null}

        {isSewingOwner && activeTab === "week" ? (
          <section className="space-y-3">
            <header className="flex items-center gap-3 rounded-2xl bg-card p-4">
              <ClipboardList className="size-5 text-primary" />
              <div>
                <h2 className="text-sm font-extrabold">إنجازات الأسبوع</h2>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  {weeklyEntries.length} مرحلة مسجلة · {numberLabel(weeklyTotal)} قطعة
                </p>
              </div>
            </header>
            {weeklyEntries.length ? (
              weeklyEntries.map((entry) => (
                <article
                  key={entry.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold">{entry.orderTitle}</p>
                    <p className="mt-1 text-[10px] text-muted-foreground">
                      {entry.workerName} · {stageTitle(entry.stage)} · {dateLabel(entry.workDate)}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-emerald-50 px-2 py-1 text-[10px] font-bold text-emerald-800">
                    {numberLabel(entry.quantity)} قطعة
                  </span>
                </article>
              ))
            ) : (
              <Empty label="سيُسجّل الإنجاز تلقائياً هنا عند إتمام أي مرحلة." />
            )}
          </section>
        ) : null}
      </main>
      <QworxBottomNav active="profile" />
    </div>
  );
}

function ModelItem({
  model,
  onEdit,
  onDelete,
}: {
  model: QworxSewingModel;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <article className="flex items-center gap-3 rounded-2xl border border-border bg-card p-4">
      <Scissors className="size-4 shrink-0 text-primary" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-bold">{model.name}</p>
        <p className="mt-1 text-[11px] text-muted-foreground">
          {[
            model.shape,
            model.dimensions,
            `${numberLabel(model.fabricLengthMeters)} متر قماش`,
            model.requiresPadding ? "يتطلب تبناج" : "بدون تبناج",
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      </div>
      <div className="flex shrink-0 gap-1">
        <button
          type="button"
          onClick={onEdit}
          aria-label={`تعديل ${model.name}`}
          className="flex size-9 items-center justify-center rounded-lg text-primary hover:bg-primary/10"
        >
          <Pencil className="size-4" />
        </button>
        <button
          type="button"
          onClick={onDelete}
          aria-label={`حذف ${model.name}`}
          className="flex size-9 items-center justify-center rounded-lg text-destructive hover:bg-destructive/10"
        >
          <Trash2 className="size-4" />
        </button>
      </div>
    </article>
  );
}

function SewingOrderCard({
  order,
  receiptValue,
  onReceiptChange,
  onConfirmReceipt,
  onAccept,
  onReject,
  isOwner,
  currentUserId,
  canConfirmReceipt,
  onClaim,
  onComplete,
  disabled,
}: {
  order: QworxSewingOrder;
  receiptValue: string;
  onReceiptChange: (value: string) => void;
  onConfirmReceipt: () => void;
  onAccept: () => void;
  onReject: () => void;
  isOwner: boolean;
  currentUserId: string;
  canConfirmReceipt: boolean;
  onClaim: () => void;
  onComplete: () => void;
  disabled: boolean;
}) {
  const isAssignedWorker = currentUserId === order.workerId;
  const availableStage = order.status === "available" && order.currentStage !== "completed";
  const receiptAllowed = ["awaitingAcceptance", "awaitingFabric", "available"].includes(
    order.status,
  );
  const statusLabel =
    order.status === "awaitingAcceptance"
      ? "بانتظار موافقة الورشة"
      : order.status === "awaitingFabric"
        ? "بانتظار استلام القماش"
        : order.status === "available"
          ? "جاهزة للحجز"
          : order.status === "reserved"
            ? "قيد التنفيذ"
            : order.status === "rejected"
              ? "مرفوضة"
            : "منجزة";
  return (
    <article className="space-y-3 rounded-2xl border border-border bg-card p-4">
      <header className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="truncate text-sm font-extrabold">{order.title}</h3>
          <p className="mt-1 text-[10px] text-muted-foreground">
            {order.workshopName}
            {order.partnerWorkshopId ? " · طلب مرتبط" : ""}
          </p>
        </div>
        <span className="shrink-0 rounded-full bg-surface px-2.5 py-1 text-[10px] font-bold">
          {statusLabel} · {stageTitle(order.currentStage)}
        </span>
      </header>
      <p className="text-xs leading-5 text-secondary-foreground">
        {order.modelName} · {order.shape || "—"} · {order.dimensions || "المقاس غير محدد"} ·{" "}
        {numberLabel(order.quantity)} قطعة
      </p>
      <p className="text-[10px] text-muted-foreground">
        التسليم: {dateLabel(order.deliveryDate)} ·{" "}
        {order.requiresPadding ? "يتطلب تبناج" : "لا يتطلب تبناج"}
      </p>
      {order.notes ? (
        <p className="whitespace-pre-wrap rounded-xl bg-surface p-3 text-xs leading-5">
          {order.notes}
        </p>
      ) : null}
      {order.steps.length ? (
        <ol className="space-y-2 border-s-2 border-border ps-3">
          {order.steps.map((step) => (
            <li key={step.id} className="text-[10px]">
              <strong>{stageTitle(step.stage)}:</strong>{" "}
              {step.status === "completed"
                ? `أنجزها ${step.workerName ?? "عامل"} · ${step.completedAt ? dateLabel(step.completedAt.slice(0, 10)) : ""}`
                : step.status === "reserved"
                  ? `حجزها ${step.workerName ?? "عامل"}`
                  : "متاحة"}
            </li>
          ))}
        </ol>
      ) : null}
      {canConfirmReceipt && receiptAllowed && !order.receivedAt ? (
        <div className="flex items-center gap-2 border-t border-border pt-3">
          <label className="min-w-0 flex-1 text-[10px] font-semibold text-muted-foreground">
            القماش المستلم (متر)
            <WesternNumericInput
              value={receiptValue}
              onChange={(event) => onReceiptChange(event.target.value)}
              type="number"
              min="0"
              step="0.01"
              className="mt-1 h-10 w-full rounded-lg border border-border bg-background px-2 text-xs"
            />
          </label>
          <button
            type="button"
            onClick={onConfirmReceipt}
            disabled={disabled}
            className="mt-4 min-h-10 rounded-lg bg-foreground px-3 text-[10px] font-bold text-background disabled:opacity-50"
          >
            تأكيد الاستلام
          </button>
        </div>
      ) : canConfirmReceipt && order.receivedAt ? (
        <p className="rounded-lg bg-emerald-50 px-3 py-2 text-[10px] font-semibold text-emerald-800">
          تم تأكيد استلام {numberLabel(order.receivedFabricLengthMeters ?? 0)} متر من القماش.
        </p>
      ) : null}
      {isOwner && order.status === "awaitingAcceptance" ? (
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onAccept}
            disabled={disabled}
            className="min-h-11 rounded-xl bg-primary text-xs font-bold text-primary-foreground disabled:opacity-50"
          >
            أقبل
          </button>
          <button
            type="button"
            onClick={onReject}
            disabled={disabled}
            className="min-h-11 rounded-xl border border-border text-xs font-bold text-destructive disabled:opacity-50"
          >
            أرفض
          </button>
        </div>
      ) : !isOwner && availableStage ? (
        <button
          type="button"
          onClick={onClaim}
          disabled={disabled}
          className="min-h-11 w-full rounded-xl bg-foreground text-xs font-bold text-background disabled:opacity-50"
        >
          حجز مرحلة {stageTitle(order.currentStage)}
        </button>
      ) : !isOwner && isAssignedWorker && order.status === "reserved" ? (
        <button
          type="button"
          onClick={onComplete}
          disabled={disabled}
          className="min-h-11 w-full rounded-xl bg-emerald-700 text-xs font-bold text-white disabled:opacity-50"
        >
          تم {stageTitle(order.currentStage)}
        </button>
      ) : order.status === "completed" ? (
        <p className="rounded-lg bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800">
          اكتملت الخياطة وأصبحت جاهزة للاستلام.
        </p>
      ) : order.status === "reserved" ? (
        <p className="text-[10px] font-semibold text-muted-foreground">
          محجوزة للعامل المسؤول عن المرحلة الحالية.
        </p>
      ) : null}
    </article>
  );
}

function Empty({ label }: { label: string }) {
  return (
    <p className="rounded-2xl border border-dashed border-border bg-card px-4 py-7 text-center text-xs text-muted-foreground">
      {label}
    </p>
  );
}
