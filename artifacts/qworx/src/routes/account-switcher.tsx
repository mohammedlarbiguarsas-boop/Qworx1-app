import { SignIn, useAuth, useSessionList, useUser } from "@clerk/react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, Check, CircleUserRound, House, Plus, RefreshCw } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { useI18n } from "@/lib/i18n";
import { useQworxState } from "@/lib/qworx";

export const Route = createFileRoute("/account-switcher")({
  head: () => ({
    meta: [
      { title: "اختيار الحساب — Qworx" },
      {
        name: "description",
        content: "اختر حساباً محفوظاً أو سجّل الدخول بحساب موجود.",
      },
    ],
  }),
  component: AccountSwitcherScreen,
});

function AccountSwitcherScreen() {
  const { dir } = useI18n();
  const navigate = useNavigate();
  const { isLoaded, sessions, setActive } = useSessionList();
  const { isLoaded: isAuthLoaded, isSignedIn, sessionId } = useAuth();
  const { user } = useUser();
  const { state } = useQworxState();
  const [switchingId, setSwitchingId] = useState("");
  const [returningHome, setReturningHome] = useState(false);
  const [showSignIn, setShowSignIn] = useState(false);
  const [error, setError] = useState("");
  const [loadingTimedOut, setLoadingTimedOut] = useState(false);
  const authPending = !isAuthLoaded || (isSignedIn && !isLoaded);
  const accountsLoading = authPending && !loadingTimedOut;

  useEffect(() => {
    if (!authPending) {
      setLoadingTimedOut(false);
      return;
    }
    const timer = window.setTimeout(() => setLoadingTimedOut(true), 3000);
    return () => window.clearTimeout(timer);
  }, [authPending]);

  const accounts = useMemo(() => {
    const activeSessions = [...(sessions ?? [])]
      .filter((session) => session.status === "active")
      .sort((a, b) => Number(b.id === sessionId) - Number(a.id === sessionId));
    const uniqueAccounts = new Map<
      string,
      (typeof activeSessions)[number]
    >();

    for (const session of activeSessions) {
      const accountId =
        session.publicUserData.userId ?? session.user?.id ?? session.id;
      if (!uniqueAccounts.has(accountId)) uniqueAccounts.set(accountId, session);
    }

    return [...uniqueAccounts.values()];
  }, [sessionId, sessions]);

  const switchToAccount = async (sessionIdToActivate: string) => {
    if (!setActive) return;
    setSwitchingId(sessionIdToActivate);
    setError("");
    try {
      await setActive({ session: sessionIdToActivate, redirectUrl: "/" });
    } catch {
      setError("تعذر تبديل الحساب. حاول مرة أخرى.");
      setSwitchingId("");
    }
  };

  const returnToHome = async () => {
    setError("");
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

    const savedSession = accounts[0];
    if (!savedSession || !setActive) return;
    setReturningHome(true);
    try {
      await setActive({ session: savedSession.id, redirectUrl: "/onboarding" });
    } catch {
      setError("تعذر استعادة الجلسة المحفوظة. حاول مرة أخرى.");
      setReturningHome(false);
    }
  };

  return (
    <div dir={dir} className="min-h-screen bg-background pb-10">
      <main className="mx-auto max-w-md px-5 pb-10">
        <header className="flex items-center gap-3 pb-5 pt-8">
          <button
            type="button"
            onClick={() => void navigate({ to: "/" })}
            className="flex size-10 items-center justify-center rounded-full border border-border bg-card text-foreground"
            aria-label="رجوع"
          >
            <ArrowLeft className="size-4" />
          </button>
          <h1 className="text-2xl font-extrabold tracking-tight text-foreground">
            اختيار الحساب
          </h1>
        </header>

        {isSignedIn || accounts.length > 0 ? (
          <button
            type="button"
            onClick={() => void returnToHome()}
            disabled={returningHome || accountsLoading}
            className="mb-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-foreground px-4 py-3.5 text-sm font-bold text-background disabled:opacity-60"
          >
            <House className="size-4" />
            {returningHome ? "جارٍ العودة إلى الحساب…" : "العودة إلى الرئيسية"}
          </button>
        ) : null}

        <section className="rounded-3xl border border-border bg-card p-4 shadow-sm">
          <div className="mb-4">
            <h2 className="text-base font-bold text-foreground">الحسابات المحفوظة</h2>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              اختر الحساب الذي تريد المتابعة به على هذا الجهاز.
            </p>
          </div>

          {accountsLoading ? (
            <div className="space-y-3" aria-label="جارٍ تحميل الحسابات">
              {[0, 1].map((item) => (
                <div key={item} className="h-[76px] animate-pulse rounded-2xl bg-muted" />
              ))}
            </div>
          ) : loadingTimedOut ? (
            <p role="status" className="rounded-2xl bg-secondary/70 px-4 py-5 text-center text-sm text-muted-foreground">
              تعذر تحميل الحسابات المحفوظة. أعد المحاولة بعد تحديث الصفحة.
            </p>
          ) : accounts.length ? (
            <div className="space-y-2">
              {accounts.map((session) => {
                const accountId =
                  session.publicUserData.userId ?? session.user?.id ?? session.id;
                const isCurrent = accountId === user?.id || session.id === sessionId;
                const displayName =
                  [session.publicUserData.firstName, session.publicUserData.lastName]
                    .filter(Boolean)
                    .join(" ") ||
                  session.publicUserData.username ||
                  session.publicUserData.identifier ||
                  "حساب Qworx";
                const avatar =
                  session.user?.imageUrl ?? session.publicUserData.imageUrl;

                return (
                  <button
                    key={accountId}
                    type="button"
                    disabled={isCurrent || switchingId.length > 0}
                    onClick={() => void switchToAccount(session.id)}
                    className="flex w-full items-center gap-3 rounded-2xl border border-border px-3 py-3 text-start transition-colors hover:bg-secondary disabled:cursor-default disabled:hover:bg-transparent"
                  >
                    {avatar ? (
                      <img
                        src={avatar}
                        alt=""
                        className="size-11 shrink-0 rounded-full object-cover"
                      />
                    ) : (
                      <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-secondary text-muted-foreground">
                        <CircleUserRound className="size-6" />
                      </span>
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-bold text-foreground">
                        {displayName}
                      </span>
                      <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                        {session.publicUserData.identifier}
                      </span>
                    </span>
                    {isCurrent ? (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-secondary px-2.5 py-1 text-[11px] font-semibold text-foreground">
                        <Check className="size-3.5" />
                        الحالي
                      </span>
                    ) : switchingId === session.id ? (
                      <RefreshCw className="size-4 shrink-0 animate-spin text-muted-foreground" />
                    ) : (
                      <span className="text-xs font-semibold text-primary">اختيار</span>
                    )}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="rounded-2xl bg-secondary/70 px-4 py-5 text-center">
              <CircleUserRound className="mx-auto size-8 text-muted-foreground" />
              <p className="mt-2 text-sm font-semibold text-foreground">
                لا توجد حسابات محفوظة بعد
              </p>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                سجّل الدخول بحساب موجود لإضافته إلى قائمة الاختيار.
              </p>
            </div>
          )}

          {error ? (
            <p role="alert" className="mt-3 text-sm text-destructive">
              {error}
            </p>
          ) : null}

          {showSignIn ? (
            <div className="mt-4 rounded-2xl border border-border bg-background p-3">
              <div className="mb-3 flex items-center justify-between gap-2">
                <p className="text-sm font-bold text-foreground">الدخول بحساب موجود</p>
                <button
                  type="button"
                  onClick={() => setShowSignIn(false)}
                  className="text-xs font-semibold text-muted-foreground"
                >
                  إغلاق
                </button>
              </div>
              <SignIn
                routing="hash"
                withSignUp={false}
                forceRedirectUrl="/account-switcher"
              />
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setShowSignIn(true)}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-foreground px-4 py-3 text-sm font-bold text-background"
            >
              <Plus className="size-4" />
              الدخول بحساب موجود
            </button>
          )}

          <p className="mt-3 text-center text-[11px] text-muted-foreground">
            هذه الشاشة لا تنشئ حساباً جديداً ولا تنهي جلسة الحساب الحالي.
          </p>
        </section>
      </main>
    </div>
  );
}
