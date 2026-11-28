import { HandleSSOCallback, SignIn, SignUp, useSignIn } from "@clerk/react";
import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight, LoaderCircle } from "lucide-react";
import { useEffect, useState } from "react";

import { DevTestLoginEntry } from "@/components/DevTestLoginEntry";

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

const hideClerkSocialButtons = {
  elements: {
    socialButtonsRoot: { display: "none" },
    socialButtons: { display: "none" },
    socialButtonsBlockButton: { display: "none" },
    dividerRow: { display: "none" },
  },
};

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
  const [authWidgetAttempt, setAuthWidgetAttempt] = useState(0);
  const errorText = googleError || authErrorText(oauthError);
  const retryAuthWidget = () => setAuthWidgetAttempt((attempt) => attempt + 1);

  useEffect(() => {
    const resetPendingAfterHistoryReturn = () => {
      if (googlePending) {
        setGoogleError("لم يكتمل تسجيل الدخول عبر Google. أعد المحاولة أو استخدم البريد الإلكتروني.");
        setGooglePending(false);
      }
    };
    window.addEventListener("pageshow", resetPendingAfterHistoryReturn);
    return () => window.removeEventListener("pageshow", resetPendingAfterHistoryReturn);
  }, [googlePending]);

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
      <section className="mt-7">
        <img
          src="/icons/qworx-icon-B3-light.svg"
          alt="Qworx"
          width={48}
          height={48}
          className="mx-auto mb-4 size-12"
        />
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
              key={authWidgetAttempt}
              routing="path"
              path="/sign-in"
              oauthFlow="redirect"
              forceRedirectUrl={returnTo}
              fallbackRedirectUrl={returnTo}
              signUpForceRedirectUrl={returnTo}
              signUpFallbackRedirectUrl={returnTo}
              signUpUrl="/sign-up"
              appearance={hideClerkSocialButtons}
              fallback={
                <ClerkWidgetFallback
                  mode="signIn"
                  onRetry={retryAuthWidget}
                />
              }
            />
          ) : (
            <SignUp
              key={authWidgetAttempt}
              routing="path"
              path="/sign-up"
              oauthFlow="redirect"
              forceRedirectUrl={returnTo}
              fallbackRedirectUrl={returnTo}
              signInForceRedirectUrl={returnTo}
              signInFallbackRedirectUrl={returnTo}
              signInUrl="/sign-in"
              appearance={hideClerkSocialButtons}
              fallback={
                <ClerkWidgetFallback
                  mode="signUp"
                  onRetry={retryAuthWidget}
                />
              }
            />
          )}
        </div>

        {import.meta.env.DEV ? <DevTestLoginEntry /> : null}

      </section>
    </main>
  );
}

function ClerkWidgetFallback({
  mode,
  onRetry,
}: {
  mode: ClerkAuthMode;
  onRetry: () => void;
}) {
  const [timedOut, setTimedOut] = useState(false);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => setTimedOut(true), 8_000);
    return () => window.clearTimeout(timeoutId);
  }, []);

  if (timedOut) {
    return (
      <div className="space-y-3 py-4 text-center">
        <p role="alert" className="text-sm leading-relaxed text-destructive">
          تعذّر تحميل التسجيل. تحقق من الاتصال
        </p>
        <button
          type="button"
          onClick={onRetry}
          className="min-h-11 rounded-xl border border-border px-5 text-sm font-bold text-foreground hover:bg-muted"
        >
          إعادة المحاولة
        </button>
      </div>
    );
  }

  return (
    <p role="status" className="py-4 text-center text-sm text-muted-foreground">
      {mode === "signIn" ? "جارٍ تحميل نموذج الدخول…" : "جارٍ تحميل نموذج التسجيل…"}
    </p>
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
  const navigate = useNavigate();
  const isCancelled = [providerError, providerErrorDescription]
    .some((value) => value?.toLowerCase().includes("cancel") || value?.toLowerCase().includes("access_denied"));
  const callbackError = providerError || providerErrorDescription;

  useEffect(() => {
    if (!callbackError) return;
    const destination = new URL(authPath(mode), window.location.origin);
    destination.searchParams.set("returnTo", returnTo);
    destination.searchParams.set("oauthError", isCancelled ? "cancelled" : "failed");
    window.location.replace(destination.toString());
  }, [callbackError, isCancelled, mode, returnTo]);

  if (callbackError) {
    return <CallbackStatus label="نعيدك إلى شاشة الدخول مع توضيح المشكلة…" />;
  }

  return (
    <main dir="rtl" className="flex min-h-[100dvh] flex-col items-center justify-center bg-background px-5 text-center">
      <HandleSSOCallback
        navigateToApp={({ decorateUrl }) => {
          const destination = decorateUrl(returnTo);
          if (destination.startsWith("http")) {
            window.location.href = destination;
            return;
          }
          void navigate({ to: destination as never, replace: true });
        }}
        navigateToSignIn={() =>
          void navigate({
            to: "/sign-in",
            search: { returnTo, oauthError: "failed" },
            replace: true,
          })
        }
        navigateToSignUp={() =>
          void navigate({
            to: "/sign-up",
            search: { returnTo },
            replace: true,
          })
        }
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
