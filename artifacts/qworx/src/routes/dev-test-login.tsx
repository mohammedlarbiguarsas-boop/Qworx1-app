import { useAuth, useSignIn } from "@clerk/react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight, LoaderCircle } from "lucide-react";
import { useState } from "react";

import { createDevTestLogin } from "@workspace/api-client-react";
import { useDevTestLoginStatus, devTestRoles, type DevTestRole } from "@/lib/dev-test-login";

export const Route = createFileRoute("/dev-test-login")({
  head: () => ({
    meta: [{ title: "حسابات الاختبار — Qworx" }, { name: "robots", content: "noindex, nofollow" }],
  }),
  component: DevTestLoginScreen,
});

function DevTestLoginScreen() {
  const navigate = useNavigate();
  const { isLoaded } = useAuth();
  const { signIn } = useSignIn();
  const { data: status, isLoading: checkingStatus, isError } = useDevTestLoginStatus();
  const [pendingRole, setPendingRole] = useState<DevTestRole | null>(null);
  const [error, setError] = useState("");

  const startTestSession = async (role: DevTestRole) => {
    if (!signIn || pendingRole) return;
    setPendingRole(role);
    setError("");

    try {
      const { ticket } = await createDevTestLogin({ role });
      const signInResult = await signIn.ticket({ ticket });
      if (signInResult.error) throw signInResult.error;
      if (signIn.status !== "complete") {
        throw new Error("The Clerk test sign-in did not complete.");
      }

      const finalized = await signIn.finalize();
      if (finalized.error) throw finalized.error;
      await navigate({ to: "/", replace: true });
    } catch {
      setError("تعذّر فتح حساب الاختبار. تأكد من تفعيل الميزة في بيئة التطوير ثم أعد المحاولة.");
      setPendingRole(null);
    }
  };

  if (!import.meta.env.DEV) {
    return <DevTestLoginUnavailable message="هذه الصفحة متاحة في بيئة التطوير فقط." />;
  }

  return (
    <main
      dir="rtl"
      className="mx-auto flex min-h-[100dvh] max-w-md flex-col bg-background px-5 pb-8 pt-8"
    >
      <Link
        to="/"
        className="inline-flex min-h-10 w-fit items-center gap-2 text-sm font-semibold text-muted-foreground hover:text-foreground"
      >
        <ArrowRight className="size-4" />
        العودة إلى التطبيق
      </Link>

      <section className="mt-8 rounded-3xl border border-border bg-card p-5 shadow-sm">
        <h1 className="text-2xl font-extrabold text-foreground">دخول اختبار الأدوار</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          اختر حساباً للاختبار. يتم الدخول عبر تذكرة Clerk قصيرة العمر، ولا يتغير تسجيل الدخول
          العادي.
        </p>

        {checkingStatus ? (
          <div
            role="status"
            className="mt-6 flex items-center justify-center gap-2 py-5 text-sm text-muted-foreground"
          >
            <LoaderCircle className="size-4 animate-spin" />
            جارٍ التحقق من الإعداد…
          </div>
        ) : isError || !status?.enabled ? (
          <div className="mt-6 rounded-2xl bg-muted px-4 py-4 text-sm leading-relaxed text-muted-foreground">
            دخول الاختبار غير مفعّل. فعّل
            <span dir="ltr" className="mx-1 inline-block font-mono text-xs text-foreground">
              QWORX_DEV_TEST_LOGIN_ENABLED=true
            </span>
            في بيئة التطوير فقط.
          </div>
        ) : !isLoaded ? (
          <div
            role="status"
            className="mt-6 flex items-center justify-center gap-2 py-5 text-sm text-muted-foreground"
          >
            <LoaderCircle className="size-4 animate-spin" />
            جارٍ تجهيز تسجيل الدخول…
          </div>
        ) : (
          <div className="mt-6 grid gap-3">
            {devTestRoles.map((role) => (
              <button
                key={role.id}
                type="button"
                disabled={pendingRole !== null}
                onClick={() => void startTestSession(role.id)}
                className="flex min-h-14 items-center gap-3 rounded-2xl border border-border bg-background px-4 text-start text-base font-bold text-foreground transition-colors hover:bg-secondary disabled:cursor-wait disabled:opacity-60"
              >
                <span aria-hidden="true" className="text-2xl">
                  {role.icon}
                </span>
                <span className="flex-1">{role.label}</span>
                {pendingRole === role.id ? <LoaderCircle className="size-5 animate-spin" /> : null}
              </button>
            ))}
          </div>
        )}

        {error ? (
          <p
            role="alert"
            className="mt-4 rounded-xl bg-destructive/10 px-3 py-2 text-sm leading-relaxed text-destructive"
          >
            {error}
          </p>
        ) : null}
      </section>
    </main>
  );
}

function DevTestLoginUnavailable({ message }: { message: string }) {
  return (
    <main
      dir="rtl"
      className="mx-auto flex min-h-[100dvh] max-w-md flex-col items-center justify-center px-6 text-center"
    >
      <p className="text-base font-semibold text-foreground">{message}</p>
      <Link to="/" className="mt-4 rounded-xl border border-border px-4 py-2 text-sm font-bold">
        العودة
      </Link>
    </main>
  );
}
