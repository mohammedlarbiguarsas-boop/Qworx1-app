import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useAuth, useClerk, useSessionList, useUser } from "@clerk/react";
import { House } from "lucide-react";
import { useEffect, useState } from "react";

import { ProfessionCards } from "@/components/ProfessionCards";
import type { Profession } from "@/lib/profession";
import { useQworxAction } from "@workspace/api-client-react";
import { useQworxState } from "@/lib/qworx";

export const Route = createFileRoute("/onboarding")({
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
  const navigate = useNavigate();
  const { user } = useUser();
  const { isLoaded: authLoaded, isSignedIn } = useAuth();
  const { signOut } = useClerk();
  const { isLoaded: sessionsLoaded, sessions, setActive } = useSessionList();
  const { state, isLoading, isError: profileLoadError, refetch } = useQworxState();
  const saveProfile = useQworxAction();
  const profile = state?.profile;
  const devTestRole = user?.publicMetadata["qworxDevTestRole"];
  const userId = user?.id;
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [selectedProfession, setSelectedProfession] = useState<Profession | null>(null);
  const [returningHome, setReturningHome] = useState(false);
  const [returnError, setReturnError] = useState("");
  const [profileLoadTimedOut, setProfileLoadTimedOut] = useState(false);
  const savedSession = sessions?.find((session) => session.status === "active");
  useEffect(() => {
    if (!authLoaded || !isSignedIn || !isLoading) {
      setProfileLoadTimedOut(false);
      return;
    }
    const timeout = window.setTimeout(() => setProfileLoadTimedOut(true), 10_000);
    return () => window.clearTimeout(timeout);
  }, [authLoaded, isLoading, isSignedIn]);

  const returnToSignIn = async () => {
    try {
      await signOut({ redirectUrl: "/sign-in" });
    } catch {
      setReturnError("تعذر إنهاء الجلسة. أعد تحميل الصفحة أو حاول مرة أخرى.");
    }
  };
  useEffect(() => {
    if (isLoading || !isSignedIn || !profile?.role) return;
    if (typeof devTestRole === "string") {
      if (profile.role === "supplier" && userId) {
        void navigate({
          to: "/suppliers/$supplierId",
          params: { supplierId: userId },
          replace: true,
        });
      } else if (profile.role === "transporter") {
        void navigate({ to: "/transporter/trips", replace: true });
      } else if (profile.role === "customer") {
        void navigate({ to: "/workshop-gallery", replace: true });
      } else {
        void navigate({ to: "/", replace: true });
      }
      return;
    }
    const stage = profile.profileDetails?.onboardingStage;
    if (stage === "profile") {
      void navigate({ to: "/setup-profile", replace: true });
    } else if (stage === "models" && profile.role === "workshopOwner") {
      void navigate({ to: "/management/models", replace: true });
    } else if (profile.role === "transporter") {
      void navigate({ to: "/transporter/trips", replace: true });
    } else if (profile.role === "supplier" && user?.id) {
      void navigate({ to: "/suppliers/$supplierId", params: { supplierId: user.id }, replace: true });
    } else if (profile.role === "customer") {
      void navigate({ to: "/workshop-gallery", replace: true });
    } else {
      void navigate({ to: "/", replace: true });
    }
  }, [devTestRole, isLoading, isSignedIn, navigate, profile, userId]);

  const returnToHome = async () => {
    setReturnError("");
    if (isSignedIn) {
      const role = profile?.role;
      if (profile?.profileDetails?.onboardingStage === "profile") {
        void navigate({ to: "/setup-profile" });
      } else if (profile && role === "workshopOwner" && profile.profileDetails?.onboardingStage === "models") {
        void navigate({ to: "/management/models" });
      } else if (role === "supplier" && user?.id) {
        void navigate({
          to: "/suppliers/$supplierId",
          params: { supplierId: user.id },
        });
      } else if (role === "transporter") {
        void navigate({ to: "/transporter/trips" });
      } else if (role === "customer") {
        void navigate({ to: "/workshop-gallery" });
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
      if (profession === "workshopOwner" || profession === "sewing") {
        await saveProfile.mutateAsync({ data: { action: "createWorkshop", data: { name } } });
      }
      navigate({ to: "/setup-profile" });
    } catch {
      setError("تعذر تثبيت الدور الآن. إذا سبق ربط هذا الحساب بدور آخر، سجّل الدخول بالحساب المناسب.");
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
            <Link
              to="/sign-up"
              className="flex h-12 w-full items-center justify-center rounded-xl bg-foreground px-5 text-sm font-bold text-background shadow-sm"
            >
              إنشاء حساب جديد
            </Link>
            <Link
              to="/sign-in"
              className="flex h-12 w-full items-center justify-center rounded-xl border border-border bg-card px-5 text-sm font-bold text-foreground"
            >
              تسجيل الدخول
            </Link>
          </div>
        )}
        {isSignedIn && authLoaded && !isLoading && !profileLoadError && !profileLoadTimedOut && !profile?.role && (
          <div className="mt-8">
            <h2 className="mb-3 text-sm font-extrabold text-foreground">اختر واجهة واحدة لحسابك</h2>
            <ProfessionCards
              selectedProfession={selectedProfession}
              onSelect={(next) => {
                setSelectedProfession(next);
                setError("");
              }}
              disabled={saving}
            />
            {selectedProfession ? (
              <>
                <p className="mt-4 rounded-xl bg-secondary/70 px-3.5 py-3 text-xs leading-relaxed text-muted-foreground">
                  بعد التأكيد، يثبت هذا الدور على الحساب ولا يمكن تغييره لاحقاً. يمكنك اختيار حساب آخر للدخول بدور مختلف.
                </p>
                <button
                  type="button"
                  onClick={() => void selectProfession(selectedProfession)}
                  disabled={saving}
                  data-testid="button-confirm-account-role"
                  className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-foreground px-4 text-sm font-bold text-background disabled:opacity-60"
                >
                  {saving ? "جارٍ تثبيت الدور…" : "تأكيد الدور ومتابعة"}
                </button>
              </>
            ) : null}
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
        {isSignedIn && authLoaded && (profileLoadError || profileLoadTimedOut) ? (
          <section className="mt-8 rounded-2xl border border-border bg-card p-4 text-center">
            <p role="alert" className="text-sm leading-relaxed text-foreground">
              تعذر تحميل بيانات الحساب. أعد المحاولة، أو سجّل الخروج ثم ادخل مجدداً.
            </p>
            <div className="mt-4 grid gap-2">
              <button
                type="button"
                onClick={() => {
                  setProfileLoadTimedOut(false);
                  void refetch();
                }}
                className="min-h-11 rounded-xl bg-foreground px-4 text-sm font-bold text-background"
              >
                إعادة المحاولة
              </button>
              <button
                type="button"
                onClick={() => void returnToSignIn()}
                className="min-h-11 rounded-xl border border-border px-4 text-sm font-semibold text-foreground"
              >
                العودة إلى تسجيل الدخول
              </button>
            </div>
          </section>
        ) : null}

        {((isSignedIn && !isLoading && !!profile?.role) ||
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
