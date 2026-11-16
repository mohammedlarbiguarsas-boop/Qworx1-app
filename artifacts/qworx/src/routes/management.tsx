import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight, Boxes, ClipboardList, Users } from "lucide-react";
import { useEffect } from "react";

import { useI18n } from "@/lib/i18n";
import { useProfession } from "@/lib/profession";

export const Route = createFileRoute("/management")({ component: ManagementDashboard });

function ManagementDashboard() {
  const { dir } = useI18n();
  const { profession, ready } = useProfession();
  const navigate = useNavigate();

  useEffect(() => {
    if (ready && profession !== "workshopOwner") navigate({ to: "/profile" });
  }, [navigate, profession, ready]);

  if (!ready || profession !== "workshopOwner") return null;

  const links = [
    {
      to: "/management/workers" as const,
      icon: Users,
      title: "إدارة العمال والمحاسبة",
      note: "العمال · الحساب الأسبوعي",
    },
    {
      to: "/management/orders" as const,
      icon: ClipboardList,
      title: "إدارة الطلبات وتتبعها",
      note: "مراحل الإنتاج · التراجع",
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
        <div
          aria-disabled="true"
          className="flex items-center gap-4 rounded-2xl border border-dashed border-border bg-card/60 p-5 text-muted-foreground"
        >
          <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-surface">
            <Boxes className="size-5" />
          </span>
          <span>
            <span className="block font-bold">إدارة المخزون</span>
            <span className="mt-1 block text-xs">قريباً</span>
          </span>
        </div>
      </section>
    </main>
  );
}
