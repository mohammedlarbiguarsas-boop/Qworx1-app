import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Boxes,
  ClipboardList,
  Copy,
  Link2,
  Share2,
  Settings2,
  Users,
  X,
  WalletCards,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { QRCodeSVG } from "qrcode.react";

import { useI18n } from "@/lib/i18n";
import { defaultWorkshopStages, useQworxState } from "@/lib/qworx";

export const Route = createFileRoute("/management/")({ component: ManagementDashboard });

function ManagementDashboard() {
  const { dir } = useI18n();
  const { state, action, isLoading } = useQworxState();
  const [inviteUrl, setInviteUrl] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [inviteCopyNotice, setInviteCopyNotice] = useState("");
  const [inviteError, setInviteError] = useState("");
  const [inviteWorkerId, setInviteWorkerId] = useState("");
  const [inviteWorkshopRoles, setInviteWorkshopRoles] = useState<string[]>([]);
  const [inviteRolesInitialized, setInviteRolesInitialized] = useState(false);
  const [workshopCodeNotice, setWorkshopCodeNotice] = useState("");
  const ownerStages = useMemo(
    () =>
      state?.workshopSettings?.find(
        (item) => item.workshopId === state?.workshop?.id,
      )?.stages.filter((stage) => stage.active) ?? defaultWorkshopStages,
    [state?.workshop?.id, state?.workshopSettings],
  );
  useEffect(() => {
    if (state?.workshop?.id && !inviteRolesInitialized) {
      setInviteWorkshopRoles(ownerStages.map((stage) => stage.key));
      setInviteRolesInitialized(true);
    }
  }, [inviteRolesInitialized, ownerStages, state?.workshop?.id]);
  const createInvite = async () => {
    setInviteError("");
    setInviteCopyNotice("");
    try {
      const response = await action.mutateAsync({
        data: {
          action: "createInvite",
          data: {
            ...(inviteWorkerId ? { workerId: inviteWorkerId } : {}),
            workshopRoles: inviteWorkshopRoles,
          },
        },
      });
      const token = response.result?.["token"];
      if (typeof token === "string") {
        setInviteCode(token);
        setInviteUrl(`${window.location.origin}/artisan/join?token=${token}`);
      } else {
        setInviteError("تعذر إنشاء رمز الانضمام. حاول مجدداً.");
      }
    } catch {
      setInviteError("تعذر إنشاء رمز الانضمام. تأكد من إعداد الورشة.");
    }
  };
  const copyInviteCode = async () => {
    if (!inviteCode) return;
    try {
      await navigator.clipboard.writeText(inviteCode);
      setInviteCopyNotice("تم النسخ");
    } catch {
      setInviteCopyNotice("تعذر النسخ؛ اضغط مطولاً على الكود لتحديده ونسخه.");
    }
  };
  const links = [
    {
      to: "/management/work-settings" as const,
      icon: Settings2,
      title: "إعدادات سير العمل والأجور",
      note: "المراحل · طريقة العمل · فترات المحاسبة والأسعار",
    },
    {
      to: "/management/workers" as const,
      icon: Users,
      title: "إدارة العمال والمحاسبة",
      note: "العمال · الحساب الأسبوعي",
    },
    {
      to: "/management/inventory" as const,
      icon: Boxes,
      title: "إدارة المخزون والموردين",
      note: "رصيد المواد · الطلبيات",
    },
    {
      to: "/management/orders" as const,
      icon: ClipboardList,
      title: "طلبات وسوق عمل الورشة",
      note: "طلبات الزبائن · التوزيع على الحرفيين · التنفيذ",
    },
    {
      to: "/management/finance" as const,
      icon: WalletCards,
      title: "مالية الورشة",
      note: "الذمم · المبيعات · حركة الأموال",
    },
    {
      to: "/management/models" as const,
      icon: Settings2,
      title: "موديلات الورشة والاستهلاك",
      note: "الأطوال والمواد · تكلفة الموديل · تجربة مقاس جديد",
    },
  ];
  const isSewingOwner = state?.profile?.role === "sewing";

  if (isSewingOwner) {
    return (
      <main dir={dir} className="mx-auto min-h-screen max-w-md bg-background px-5 pb-12 pt-10">
        <Link
          to="/sewing"
          search={{ tab: "orders" }}
          className="inline-flex items-center gap-2 text-sm font-semibold text-muted-foreground"
        >
          <ArrowRight className="size-4 rtl:rotate-180" /> إدارة ورشة الخياطة
        </Link>
        <h1 className="mt-6 text-2xl font-extrabold text-foreground">إدارة العمل والأجور</h1>
        <section className="mt-6 space-y-3">
          {links.slice(0, 2).map(({ to, icon: Icon, title, note }) => (
            <Link
              key={to}
              to={to}
              className="flex items-center gap-4 rounded-2xl bg-card p-5 shadow-sm"
            >
              <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-surface">
                <Icon className="size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-bold text-foreground">{title}</span>
                <span className="mt-1 block text-xs text-muted-foreground">{note}</span>
              </span>
              <ArrowRight className="size-4 shrink-0 text-muted-foreground rtl:rotate-180" />
            </Link>
          ))}
        </section>
      </main>
    );
  }

  return (
    <main dir={dir} className="mx-auto min-h-screen max-w-md bg-background px-5 pb-12 pt-10">
      <Link
        to="/profile"
        className="inline-flex items-center gap-2 text-sm font-semibold text-muted-foreground"
      >
        <ArrowRight className="size-4 rtl:rotate-180" /> الحساب
      </Link>
      <h1 className="mt-6 text-2xl font-extrabold text-foreground">لوحة تحكم الإدارة</h1>
      <p className="mt-1 text-sm text-muted-foreground">إدارة عمليات الورشة من مكان واحد.</p>
      <section className="mt-6 space-y-3">
        {links.map(({ to, icon: Icon, title, note }) => (
          <Link
            key={to}
            to={to}
            className="flex items-center gap-4 rounded-2xl bg-card p-5 shadow-sm"
          >
            <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-surface">
              <Icon className="size-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-bold text-foreground">{title}</span>
              <span className="mt-1 block text-xs text-muted-foreground">{note}</span>
            </span>
            <ArrowRight className="size-4 shrink-0 text-muted-foreground rtl:rotate-180" />
          </Link>
        ))}
      </section>
      <section
        className="mt-5 rounded-2xl border border-border bg-card p-4"
        data-testid="section-workshop-identity"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-bold text-foreground">معرّف الورشة وربط الموردين</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              شارك الرمز ليربط المورد مخزونه وفواتيره بورشتك.
            </p>
          </div>
          <Link2 className="mt-1 size-5 shrink-0 text-primary" />
        </div>
        {state?.workshop?.publicCode ? (
          <div className="mt-4 grid grid-cols-[1fr_auto] items-center gap-3 rounded-xl bg-surface p-3">
            <div>
              <p className="text-[10px] text-muted-foreground">معرّف الورشة</p>
              <p
                className="mt-1 font-mono text-lg font-extrabold tracking-wider"
                dir="ltr"
                data-testid="text-workshop-public-code"
              >
                {state.workshop.publicCode}
              </p>
            </div>
            <div className="rounded-lg bg-white p-2">
              <QRCodeSVG value={state.workshop.publicCode} size={88} />
            </div>
          </div>
        ) : isLoading ? (
          <div className="mt-4 h-24 animate-pulse rounded-xl bg-surface" />
        ) : (
          <p className="mt-3 text-xs text-muted-foreground">سيظهر المعرّف بعد إعداد الورشة.</p>
        )}
        {state?.workshop?.publicCode ? (
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard.writeText(state.workshop!.publicCode!).then(
                  () => setWorkshopCodeNotice("تم نسخ معرّف الورشة."),
                  () => setWorkshopCodeNotice("تعذر النسخ؛ يمكنك تحديد المعرّف ونسخه."),
                );
              }}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-border py-2.5 text-xs font-bold"
              data-testid="button-copy-workshop-code"
            >
              <Copy className="size-4" /> نسخ المعرّف
            </button>
            <button
              type="button"
              onClick={() => {
                const code = state.workshop!.publicCode!;
                if (navigator.share) {
                  void navigator.share({ title: "معرّف ورشتي", text: code }).catch(() => undefined);
                } else {
                  void navigator.clipboard.writeText(code).then(
                    () => setWorkshopCodeNotice("تم نسخ المعرّف لمشاركته."),
                    () => setWorkshopCodeNotice("تعذرت المشاركة أو عملية النسخ."),
                  );
                }
              }}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-foreground py-2.5 text-xs font-bold text-background"
              data-testid="button-share-workshop-code"
            >
              <Share2 className="size-4" /> مشاركة الرمز
            </button>
          </div>
        ) : null}
        {workshopCodeNotice ? (
          <p role="status" className="mt-2 text-center text-xs text-muted-foreground">
            {workshopCodeNotice}
          </p>
        ) : null}
        {state?.linkedSuppliers?.length ? (
          <div className="mt-4 border-t border-border pt-3">
            <h3 className="text-xs font-bold">
              الموردون المرتبطون ({state.linkedSuppliers.length})
            </h3>
            <div className="mt-2 flex flex-wrap gap-2">
              {state.linkedSuppliers.map((supplier) => (
                <span
                  key={supplier.id}
                  className="rounded-full bg-background px-3 py-1.5 text-[11px] font-semibold"
                >
                  {supplier.name}
                  {supplier.city ? ` · ${supplier.city}` : ""}
                </span>
              ))}
            </div>
          </div>
        ) : null}
      </section>
      <section className="mt-5 rounded-2xl border border-border bg-card p-4">
        <h2 className="font-bold text-foreground">دعوة عامل عبر QR</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          ينتهي الرمز خلال 24 ساعة ويُستخدم لعامل واحد.
        </p>
        <label className="mt-3 block text-xs font-semibold text-muted-foreground">
          إرسال دعوة مباشرة إلى عامل
          <select
            value={inviteWorkerId}
            onChange={(event) => setInviteWorkerId(event.target.value)}
            className="mt-1 h-10 w-full rounded-xl border border-border bg-background px-3 text-sm text-foreground"
          >
            <option value="">رمز عام دون إشعار مباشر</option>
            {(state?.workerDirectory ?? []).map((worker) => (
              <option key={worker.id} value={worker.id}>
                {worker.name}
              </option>
            ))}
          </select>
        </label>
        <fieldset className="mt-3 rounded-xl border border-border p-3">
          <legend className="px-1 text-xs font-bold text-foreground">
            مراحل عمل العامل
          </legend>
          <div className="grid grid-cols-2 gap-2">
            {ownerStages.map((stage) => (
              <label
                key={stage.key}
                className="flex min-h-11 items-center gap-2 rounded-lg bg-background px-3 text-xs font-semibold"
              >
                <input
                  type="checkbox"
                  checked={inviteWorkshopRoles.includes(stage.key)}
                  onChange={(event) =>
                    setInviteWorkshopRoles((current) =>
                      event.target.checked
                        ? [...current, stage.key]
                        : current.filter((key) => key !== stage.key),
                    )
                  }
                />
                {stage.label}
              </label>
            ))}
          </div>
        </fieldset>
        <button
          type="button"
          onClick={createInvite}
          disabled={action.isPending}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-foreground px-4 py-3 text-sm font-bold text-background"
        >
          <Link2 className="size-4" />
          {action.isPending ? "جارٍ الإنشاء…" : "إنشاء رمز انضمام"}
        </button>
        {inviteError && (
          <p role="alert" className="mt-2 text-xs text-destructive">
            {inviteError}
          </p>
        )}
        {inviteUrl && (
          <div className="relative mt-4 grid justify-items-center gap-3 rounded-xl bg-white p-4">
            <button
              aria-label="إغلاق رمز الدعوة"
              onClick={() => {
                setInviteUrl("");
                setInviteCode("");
                setInviteCopyNotice("");
              }}
              className="absolute end-2 top-2 rounded-full p-1 text-gray-500"
            >
              <X className="size-4" />
            </button>
            <QRCodeSVG value={inviteUrl} size={180} />
            <div className="w-full rounded-xl border border-border bg-background p-3" dir="rtl">
              <p className="text-center text-xs font-bold text-foreground">
                كود ربط العامل بالورشة
              </p>
              <p
                dir="ltr"
                data-testid="text-workshop-worker-invite-code"
                className="mt-2 select-all break-all text-center font-mono text-sm font-extrabold tracking-wide text-foreground"
              >
                {inviteCode}
              </p>
              <button
                type="button"
                onClick={() => void copyInviteCode()}
                data-testid="button-copy-workshop-worker-invite-code"
                className="mt-3 inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-xl bg-foreground px-3 text-xs font-bold text-background"
              >
                <Copy className="size-4" />
                نسخ الكود
              </button>
              {inviteCopyNotice ? (
                <p
                  role="status"
                  className="mt-2 text-center text-[11px] font-semibold text-primary"
                >
                  {inviteCopyNotice}
                </p>
              ) : null}
              <p className="mt-2 text-center text-[10px] leading-5 text-muted-foreground">
                هذا هو الرمز نفسه الموجود داخل QR. يمكن للعامل لصقه في شاشة ربط الورشة.
              </p>
            </div>
          </div>
        )}
      </section>
      <section className="mt-5 rounded-2xl bg-card p-4">
        <h2 className="font-bold text-foreground">عمال الورشة</h2>
        {isLoading ? (
          <p className="mt-3 text-sm text-muted-foreground">جارٍ التحميل…</p>
        ) : state?.relations?.length ? (
          <div className="mt-3 divide-y divide-border">
            {state.relations.flatMap(({ profile, membership }) =>
              profile
                ? [
                    <Link
                      key={profile.id}
                      to="/artisan/workers/$workerId"
                      params={{ workerId: profile.id }}
                      className="flex items-center justify-between py-3"
                    >
                      <span className="font-semibold text-foreground">{profile.name}</span>
                      <span className="text-xs text-muted-foreground">
                        {new Date(membership.joinedAt).toLocaleDateString("ar-DZ-u-nu-latn")}
                      </span>
                    </Link>,
                  ]
                : [],
            )}
          </div>
        ) : (
          <p className="mt-2 text-sm text-muted-foreground">لا يوجد عمال مرتبطون بعد.</p>
        )}
      </section>
    </main>
  );
}
