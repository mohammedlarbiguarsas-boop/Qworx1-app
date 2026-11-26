import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { SignInButton, SignUpButton, useAuth, useSessionList, useUser } from "@clerk/react";
import { House } from "lucide-react";
import { useEffect, useState } from "react";

import { ProfessionCards } from "@/components/ProfessionCards";
import { useI18n } from "@/lib/i18n";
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
      { title: "Choose Your Profession — Qworx" },
      {
        name: "description",
        content: "Select the professional account that best matches your work on Qworx.",
      },
      { property: "og:title", content: "Choose Your Profession — Qworx" },
      {
        property: "og:description",
        content: "Select the profile that best describes your work to personalize Qworx.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: OnboardingScreen,
});

function OnboardingScreen() {
  const { changeProfession } = Route.useSearch();
  const { t, dir } = useI18n();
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
    <div dir={dir} className="min-h-screen bg-background">
      <main className="mx-auto max-w-md px-5 pb-16 pt-14">
        <img
          src="/qworx-icon-B2-scene.svg"
          alt=""
          width={220}
          height={220}
          className="mx-auto mb-8 block h-auto w-[220px]"
        />
        <h1 className="text-[28px] font-extrabold leading-tight tracking-tight text-foreground">
          {t("onboarding.title")}
        </h1>
        <p className="mt-2 text-[14px] leading-relaxed text-muted-foreground">
          {t("onboarding.subtitle")}
        </p>

        {!isSignedIn && (
          <div className="mt-8 space-y-3">
            <SignUpButton mode="modal">
              <button className="w-full rounded-2xl bg-foreground px-5 py-4 text-sm font-bold text-background">
                إنشاء حساب للمتابعة
              </button>
            </SignUpButton>
            <SignInButton mode="modal">
              <button className="w-full rounded-2xl border border-border bg-card px-5 py-4 text-sm font-bold text-foreground">
                لدي حساب بالفعل
              </button>
            </SignInButton>
          </div>
        )}
        <section className="mt-7 rounded-2xl border border-border bg-card p-4" data-testid="section-public-customer-paths">
          <h2 className="text-sm font-extrabold">تصفح كزبون دون إنشاء ملف مهني</h2>
          <Link
            to="/workshop-gallery"
            data-testid="link-public-workshop-gallery"
            className="mt-3 flex min-h-12 items-center justify-center rounded-xl bg-primary px-4 py-3 text-sm font-bold text-primary-foreground"
          >
            معرض الورشات والمعارض
          </Link>
          <p className="mt-3 text-center text-xs leading-5 text-muted-foreground">
            لمتابعة طلبية، افتح رابط التتبع الذي أرسلته لك الورشة؛ لا يلزم تسجيل الدخول.
          </p>
        </section>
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
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl border border-border bg-card px-5 py-3.5 text-sm font-bold text-foreground disabled:opacity-60"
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
      </main>
    </div>
  );
}
