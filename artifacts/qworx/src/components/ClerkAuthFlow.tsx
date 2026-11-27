import { HandleSSOCallback, SignIn, SignUp, useSignIn } from "@clerk/react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, LoaderCircle } from "lucide-react";
import { useEffect, useState } from "react";

export type ClerkAuthMode = "signIn" | "signUp";

export type ClerkAuthSearch = {
  returnTo?: string;
  oauthError?: string;
  error?: string;
  errorDescription?: string;
};

export function validateClerkAuthSearch(search: Record<string, unknown>): ClerkAuthSearch {
  return {
    ...(typeof search["returnTo"] === "string" ? { returnTo: search["returnTo"] } : {}),
    ...(typeof search["oauthError"] === "string" ? { oauthError: search["oauthError"] } : {}),
    ...(typeof search["error"] === "string" ? { error: search["error"] } : {}),
    ...(typeof search["error_description"] === "string"
      ? { errorDescription: search["error_description"] }
      : {}),
  };
}

export function safeAuthReturnTo(value?: string): string {
  if (value === "/account-switcher") return value;

  try {
    const target = new URL(value ?? "/", "https://qworx.invalid");
    if (target.origin !== "https://qworx.invalid") return "/";
    if (target.pathname !== "/artisan/join") return "/";
    const token = target.searchParams.get("token");
    if (!token || token.length > 512) return "/artisan/join";
    return `/artisan/join?token=${encodeURIComponent(token)}`;
  } catch {
    return "/";
  }
}

function authPath(mode: ClerkAuthMode) {
  return mode === "signIn" ? "/sign-in" : "/sign-up";
}

function authUrl(mode: ClerkAuthMode, returnTo: string, oauthError?: string) {
  const params = new URLSearchParams({ returnTo });
  if (oauthError) params.set("oauthError", oauthError);
  return `${authPath(mode)}?${params.toString()}`;
}

function authErrorText(code?: string) {
  if (code === "cancelled") {
    return "أُلغيت محاولة تسجيل الدخول عبر Google. يمكنك المحاولة مجدداً أو استخدام البريد الإلكتروني.";
  }
  if (code) {
    return "لم يكتمل تسجيل الدخول عبر Google. حاول مجدداً أو اختر طريقة دخول أخرى.";
  }
  return "";
}

export function ClerkAuthScreen({
  mode,
  returnTo: requestedReturnTo,
  oauthError,
}: {
  mode: ClerkAuthMode;
  returnTo?: string | undefined;
  oauthError?: string | undefined;
}) {
  const returnTo = safeAuthReturnTo(requestedReturnTo);
  const { fetchStatus, signIn } = useSignIn();
  const [googlePending, setGooglePending] = useState(false);
  const [googleError, setGoogleError] = useState("");
  const errorText = googleError || authErrorText(oauthError);

  useEffect(() => {
    const resetPendingAfterHistoryReturn = () => setGooglePending(false);
    window.addEventListener("pageshow", resetPendingAfterHistoryReturn);
    return () => window.removeEventListener("pageshow", resetPendingAfterHistoryReturn);
  }, []);

  const continueWithGoogle = async () => {
    setGoogleError("");
    if (fetchStatus === "fetching" || !signIn) {
      setGoogleError("خدمة تسجيل الدخول غير جاهزة. أعد المحاولة بعد لحظات.");
      return;
    }

    setGooglePending(true);
    try {
      const callback = new URL(`${authPath(mode)}/sso-callback`, window.location.origin);
      callback.searchParams.set("returnTo", returnTo);
      const { error } = await signIn.sso({
        strategy: "oauth_google",
        redirectUrl: returnTo,
        redirectCallbackUrl: callback.toString(),
      });
      if (error) {
        setGoogleError("تعذر بدء تسجيل الدخول عبر Google. تحقق من الاتصال ثم حاول مجدداً.");
        setGooglePending(false);
      }
    } catch {
      setGoogleError("تعذر الاتصال بـ Google. حاول مجدداً أو استخدم البريد الإلكتروني.");
      setGooglePending(false);
    }
  };

  const heading = mode === "signIn" ? "تسجيل الدخول" : "إنشاء حساب جديد";
  const alternatePath = mode === "signIn" ? "/sign-up" : "/sign-in";
  const alternateLabel = mode === "signIn" ? "إنشاء حساب جديد" : "لديك حساب؟ تسجيل الدخول";

  return (
    <main
      dir="rtl"
      className="mx-auto flex min-h-[100dvh] max-w-md flex-col bg-background px-5 pb-8 pt-8"
    >
      <Link
        to="/onboarding"
        className="inline-flex min-h-10 w-fit items-center gap-2 text-sm font-semibold text-muted-foreground hover:text-foreground"
      >
        <ArrowRight className="size-4" />
        العودة إلى شاشة البداية
      </Link>
      <section className="mt-7 rounded-3xl border border-border bg-card p-4 shadow-sm sm:p-6">
        <img
          src="/icons/qworx-icon-B3-light.svg"
          alt="Qworx"
          width={48}
          height={48}
          className="mb-4 size-12"
        />
        <h1 className="text-xl font-extrabold text-foreground">{heading}</h1>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
          تابع بأمان إلى حسابك في Qworx.
        </p>

        <button
          type="button"
          onClick={() => void continueWithGoogle()}
          disabled={fetchStatus === "fetching" || googlePending}
          className="mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-border bg-background px-4 text-sm font-bold text-foreground disabled:cursor-wait disabled:opacity-60"
        >
          {googlePending ? <LoaderCircle className="size-4 animate-spin" /> : <span aria-hidden="true" className="font-extrabold text-[#4285F4]">G</span>}
          {googlePending ? "جارٍ التحويل إلى Google…" : "المتابعة باستخدام Google"}
        </button>

        {errorText ? (
          <p role="alert" className="mt-3 rounded-xl bg-destructive/10 px-3 py-2 text-sm leading-relaxed text-destructive">
            {errorText}
          </p>
        ) : null}

        <div className="mt-5">
          {mode === "signIn" ? (
            <SignIn
              routing="path"
              path="/sign-in"
              oauthFlow="redirect"
              forceRedirectUrl={returnTo}
              fallbackRedirectUrl={returnTo}
              signUpForceRedirectUrl={returnTo}
              signUpFallbackRedirectUrl={returnTo}
              signUpUrl="/sign-up"
              appearance={{ elements: { socialButtonsBlock: "hidden" } }}
              fallback={<p role="status" className="py-4 text-center text-sm text-muted-foreground">جارٍ تحميل نموذج الدخول…</p>}
            />
          ) : (
            <SignUp
              routing="path"
              path="/sign-up"
              oauthFlow="redirect"
              forceRedirectUrl={returnTo}
              fallbackRedirectUrl={returnTo}
              signInForceRedirectUrl={returnTo}
              signInFallbackRedirectUrl={returnTo}
              signInUrl="/sign-in"
              appearance={{ elements: { socialButtonsBlock: "hidden" } }}
              fallback={<p role="status" className="py-4 text-center text-sm text-muted-foreground">جارٍ تحميل نموذج التسجيل…</p>}
            />
          )}
        </div>

        <p className="mt-4 text-center text-sm text-muted-foreground">
          <Link to={alternatePath} search={{ returnTo }} className="font-bold text-foreground underline-offset-4 hover:underline">
            {alternateLabel}
          </Link>
        </p>
      </section>
    </main>
  );
}

export function ClerkSsoCallback({
  mode,
  requestedReturnTo,
  providerError,
  providerErrorDescription,
}: {
  mode: ClerkAuthMode;
  requestedReturnTo?: string | undefined;
  providerError?: string | undefined;
  providerErrorDescription?: string | undefined;
}) {
  const returnTo = safeAuthReturnTo(requestedReturnTo);
  const isCancelled = [providerError, providerErrorDescription]
    .some((value) => value?.toLowerCase().includes("cancel") || value?.toLowerCase().includes("access_denied"));
  const callbackError = providerError || providerErrorDescription;

  useEffect(() => {
    if (!callbackError) return;
    window.location.replace(authUrl(mode, returnTo, isCancelled ? "cancelled" : "failed"));
  }, [callbackError, isCancelled, mode, returnTo]);

  if (callbackError) {
    return <CallbackStatus label="نعيدك إلى شاشة الدخول مع توضيح المشكلة…" />;
  }

  return (
    <main dir="rtl" className="flex min-h-[100dvh] flex-col items-center justify-center bg-background px-5 text-center">
      <HandleSSOCallback
        navigateToApp={({ decorateUrl }) => window.location.replace(decorateUrl(returnTo))}
        navigateToSignIn={() => window.location.replace(authUrl("signIn", returnTo, "failed"))}
        navigateToSignUp={() => window.location.replace(authUrl("signUp", returnTo))}
      />
      <CallbackStatus label="جارٍ إكمال تسجيل الدخول عبر Google…" />
      <Link to={authPath(mode)} search={{ returnTo, oauthError: "cancelled" }} className="mt-4 text-sm font-semibold text-muted-foreground underline-offset-4 hover:underline">
        إلغاء والعودة إلى شاشة الدخول
      </Link>
    </main>
  );
}

function CallbackStatus({ label }: { label: string }) {
  return (
    <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
      <LoaderCircle className="size-4 animate-spin" />
      {label}
    </p>
  );
}
