import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Boxes,
  Calculator,
  ClipboardList,
  Link2,
  Settings2,
  Users,
  X,
  WalletCards,
} from "lucide-react";
import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";

import { useI18n } from "@/lib/i18n";
import { useQworxState } from "@/lib/qworx";

export const Route = createFileRoute("/management/")({ component: ManagementDashboard });

function ManagementDashboard() {
  const { dir } = useI18n();
  const { state, action, isLoading } = useQworxState();
  const [inviteUrl, setInviteUrl] = useState("");
  const [inviteError, setInviteError] = useState("");
  const [inviteWorkerId, setInviteWorkerId] = useState("");
  const createInvite = async () => {
    try {
      const response = await action.mutateAsync({
        data: { action: "createInvite", data: inviteWorkerId ? { workerId: inviteWorkerId } : {} },
      });
      const token = response.result?.["token"];
      if (typeof token === "string")
        setInviteUrl(`${window.location.origin}/artisan/join?token=${token}`);
    } catch {
      setInviteError("تعذر إنشاء رمز الانضمام. تأكد من إعداد الورشة.");
    }
  };
  const links = [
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
      title: "إدارة الطلبات وتتبعها",
      note: "مراحل الإنتاج · التراجع",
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
      note: "المقاسات · استهلاك المواد · أسعار الوحدة",
    },
    {
      to: "/management/calculator" as const,
      icon: Calculator,
      title: "حاسبة تكلفة الصالون",
      note: "التكلفة الحقيقية · سعر البيع · الربح",
    },
  ];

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
              onClick={() => setInviteUrl("")}
              className="absolute end-2 top-2 rounded-full p-1 text-gray-500"
            >
              <X className="size-4" />
            </button>
            <QRCodeSVG value={inviteUrl} size={180} />
            <p className="break-all text-center text-[10px] text-gray-600">{inviteUrl}</p>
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
                        {new Date(membership.joinedAt).toLocaleDateString()}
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
