import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { SignInButton, SignUpButton, useAuth, useSessionList, useUser } from "@clerk/react";
import { House } from "lucide-react";
import { useEffect, useState } from "react";

import { ProfessionCards } from "@/components/ProfessionCards";
import type { Profession } from "@/lib/profession";
import { useQworxAction } from "@workspace/api-client-react";
import { useQworxState } from "@/lib/qworx";

export const Route = createFileRoute("/onboarding")({
  validateSearch: (search: Record<string, unknown>): { changeProfession?: boolean } => {
    const changeProfession =
      search["changeProfession"] === true || search["changeProfession"] === "true";
    return changeProfession ? { changeProfession: true } : {};
  },
  head: () => ({
    meta: [
      { title: "أهلاً بك في Qworx" },
      {
        name: "description",
        content: "إدارة الورشات والطلبات والنقل ومعارض الأثاث في مكان واحد.",
      },
      { property: "og:title", content: "أهلاً بك في Qworx" },
      {
        property: "og:description",
        content: "إدارة الورشات والطلبات والنقل ومعارض الأثاث في مكان واحد.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: OnboardingScreen,
});

function OnboardingScreen() {
  const { changeProfession } = Route.useSearch();
  const navigate = useNavigate();
  const { user } = useUser();
  const { isSignedIn } = useAuth();
  const { isLoaded: sessionsLoaded, sessions, setActive } = useSessionList();
  const { state, isLoading } = useQworxState();
  const saveProfile = useQworxAction();
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [returningHome, setReturningHome] = useState(false);
  const [returnError, setReturnError] = useState("");
  const savedSession = sessions?.find((session) => session.status === "active");
  useEffect(() => {
    if (isLoading) return;
    if (changeProfession) return;
    if (state?.profile?.role === "workshopOwner") navigate({ to: "/management" });
    if (state?.profile?.role === "worker") navigate({ to: "/artisan" });
    if (state?.profile?.role === "supplier" && user?.id) {
      navigate({ to: "/suppliers/$supplierId", params: { supplierId: user.id } });
    }
    if (
      state?.profile?.role &&
      state.profile.role !== "workshopOwner" &&
      state.profile.role !== "worker" &&
      state.profile.role !== "supplier"
    ) {
      navigate({ to: "/" });
    }
  }, [changeProfession, isLoading, navigate, state?.profile?.role, user?.id]);

  const returnToHome = async () => {
    setReturnError("");
    if (isSignedIn) {
      const role = state?.profile?.role;
      if (role === "workshopOwner") {
        void navigate({ to: "/management" });
      } else if (role === "worker") {
        void navigate({ to: "/artisan" });
      } else if (role === "supplier" && user?.id) {
        void navigate({
          to: "/suppliers/$supplierId",
          params: { supplierId: user.id },
        });
      } else {
        void navigate({ to: "/" });
      }
      return;
    }

    if (!savedSession || !setActive) return;
    setReturningHome(true);
    try {
      await setActive({ session: savedSession.id, redirectUrl: "/onboarding" });
    } catch {
      setReturnError("تعذر استعادة الجلسة المحفوظة. حاول مرة أخرى.");
      setReturningHome(false);
    }
  };
  const selectProfession = async (profession: Profession) => {
    if (profession === "supplier") {
      if (!user?.id) {
        setError("تعذر تحديد حساب المورد. أعد تسجيل الدخول ثم حاول مجدداً.");
        return;
      }
      setSaving(true);
      setError("");
      const name =
        user?.fullName ||
        user?.username ||
        user?.primaryEmailAddress?.emailAddress?.split("@")[0] ||
        "Qworx Supplier";
      try {
        await saveProfile.mutateAsync({
          data: { action: "saveProfile", data: { role: "supplier", name } },
        });
        navigate({ to: "/suppliers/$supplierId", params: { supplierId: user.id } });
      } catch {
        setError("تعذر حفظ حساب المورد.");
      } finally {
        setSaving(false);
      }
      return;
    }
    setSaving(true);
    setError("");
    const name =
      user?.fullName ||
      user?.username ||
      user?.primaryEmailAddress?.emailAddress?.split("@")[0] ||
      "Qworx User";
    try {
      await saveProfile.mutateAsync({
        data: { action: "saveProfile", data: { role: profession, name } },
      });
      if (profession === "workshopOwner") {
        await saveProfile.mutateAsync({ data: { action: "createWorkshop", data: { name } } });
        navigate({ to: "/management/models" });
      } else if (profession === "worker") {
        navigate({ to: "/artisan/specialty" });
      } else {
        navigate({ to: "/" });
      }
    } catch {
      setError("تعذر حفظ الحساب. تحقق من الاتصال ثم حاول مجدداً.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div dir="rtl" className="min-h-[100dvh] bg-background">
      <main className="mx-auto flex min-h-[100dvh] w-full max-w-md flex-col px-5 pb-8 pt-8">
        <img
          src="/qworx-icon-B2-scene.svg"
          alt=""
          width={220}
          height={220}
          className="mx-auto mb-7 block h-auto w-[220px]"
        />
        <header className="text-center">
          <h1 className="text-[27px] font-extrabold leading-tight tracking-tight text-foreground">
            أهلاً بك في Qworx
          </h1>
          <p className="mx-auto mt-2 max-w-sm text-[14px] leading-relaxed text-muted-foreground">
            إدارة الورشات والطلبات والنقل ومعارض الأثاث في مكان واحد.
          </p>
        </header>

        {!isSignedIn && (
          <div className="mt-8 grid gap-3">
            <SignUpButton mode="modal">
              <button className="h-12 w-full rounded-xl bg-foreground px-5 text-sm font-bold text-background shadow-sm">
                إنشاء حساب جديد
              </button>
            </SignUpButton>
            <SignInButton mode="modal">
              <button className="h-12 w-full rounded-xl border border-border bg-card px-5 text-sm font-bold text-foreground">
                تسجيل الدخول
              </button>
            </SignInButton>
          </div>
        )}
        {isSignedIn && (
          <div className="mt-8">
            <ProfessionCards onSelect={selectProfession} />
            {saving && (
              <p role="status" className="mt-3 text-center text-sm text-muted-foreground">
                جارٍ حفظ الحساب…
              </p>
            )}
            {error && (
              <p role="alert" className="mt-3 text-center text-sm text-destructive">
                {error}
              </p>
            )}
          </div>
        )}

        {((changeProfession && isSignedIn) ||
          (!isSignedIn && sessionsLoaded && !!savedSession)) && (
          <button
            type="button"
            onClick={() => void returnToHome()}
            disabled={returningHome || (isSignedIn && isLoading)}
            className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-border bg-card px-5 text-sm font-bold text-foreground disabled:opacity-60"
          >
            <House className="size-4" />
            {returningHome ? "جارٍ العودة إلى الحساب…" : "العودة إلى الرئيسية"}
          </button>
        )}
        {returnError ? (
          <p role="alert" className="mt-3 text-center text-sm text-destructive">
            {returnError}
          </p>
        ) : null}
        <div
          className="mt-auto pt-10 text-center"
          data-testid="section-public-customer-paths"
        >
          <Link
            to="/workshop-gallery"
            data-testid="link-public-workshop-gallery"
            className="inline-flex min-h-10 items-center justify-center px-3 text-sm font-semibold text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          >
            تصفح المعارض والورشات كزائر
          </Link>
          <p className="mt-2 text-[11px] leading-5 text-muted-foreground">
            لمتابعة طلبية، افتح رابط التتبع الذي أرسلته لك الورشة؛ لا يلزم تسجيل الدخول.
          </p>
        </div>
      </main>
    </div>
  );
}
