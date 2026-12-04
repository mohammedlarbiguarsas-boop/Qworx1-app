import { QueryClient, QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useRouterState,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, useRef, type ReactNode } from "react";
import { ClerkProvider, useAuth, useClerk } from "@clerk/react";
import { arSA } from "@clerk/localizations";
import { publishableKeyFromHost } from "@clerk/react/internal";
import { Capacitor } from "@capacitor/core";
import { setAuthTokenGetter, setBaseUrl } from "@workspace/api-client-react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { I18nProvider, useI18n } from "../lib/i18n";
import {
  isKnownProfession,
  ProfessionProvider,
  useProfession,
  type Profession,
} from "../lib/profession";
import { useQworxState } from "../lib/qworx";
import { saveSpecialties } from "../lib/artisan";
import { QworxHeader, QworxHeaderProvider } from "../components/QworxHeader";
import { DevTestRoleSwitcher } from "../components/DevTestRoleSwitcher";

const nativeApiUrl = (
  import.meta.env["VITE_NATIVE_API_URL"] || "https://qworx-restore.replit.app"
).replace(/\/+$/, "");
const isNativeApp = Capacitor.isNativePlatform();
const devCleanStartKey = "qworx.clean-slate.dev.v1";
const devSignOutPendingKey = "qworx.clean-slate.signout-pending.dev.v1";

if (import.meta.env.DEV && typeof window !== "undefined") {
  try {
    const storage = window.localStorage;
    if (storage.getItem(devCleanStartKey) !== "done") {
      const appKeys: string[] = [];
      for (let index = 0; index < storage.length; index += 1) {
        const key = storage.key(index);
        if (key?.startsWith("qworx.") && key !== "qworx.locale") appKeys.push(key);
      }
      appKeys.forEach((key) => storage.removeItem(key));
      storage.setItem(devCleanStartKey, "done");
      storage.setItem(devSignOutPendingKey, "yes");
    }
  } catch (error) {
    console.error("Could not reset local Qworx development state.", error);
  }
}

setBaseUrl(isNativeApp ? nativeApiUrl : null);

function NotFoundComponent() {
  const { t, dir } = useI18n();
  return (
    <div dir={dir} className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">{t("app.notFound.title")}</h2>
        <p className="mt-2 text-sm text-muted-foreground">{t("app.notFound.description")}</p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            {t("app.notFound.home")}
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: Error; reset: () => void }) {
  console.error(error);
  const router = useRouter();
  const { t, dir } = useI18n();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div dir={dir} className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          {t("app.error.title")}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {t("app.error.description")}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            {t("app.error.retry")}
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            {t("app.error.home")}
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { title: "Qworx" },
      { name: "theme-color", content: "#F5F0E6" },
      { name: "background-color", content: "#F5F0E6" },
      { name: "description", content: "منصة Qworx لإدارة أعمال الورش والموردين والحرفيين." },
      { name: "author", content: "Qworx" },
      { property: "og:title", content: "Qworx" },
      { property: "og:description", content: "منصة Qworx لإدارة أعمال الورش والموردين والحرفيين." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:site", content: "@Lovable" },
    ],
    links: [
      {
        rel: "preload",
        href: "/fonts/manrope-latin.woff2",
        as: "font",
        type: "font/woff2",
        crossOrigin: "anonymous",
      },
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "manifest", href: "/manifest.json" },
      {
        rel: "icon",
        href: "/icons/qworx-icon-B3-light.svg",
        type: "image/svg+xml",
      },
      { rel: "icon", href: "/favicon.ico", type: "image/x-icon" },
      { rel: "apple-touch-icon", href: "/apple-touch-icon.png", sizes: "180x180" },
    ],

  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="ar" dir="rtl">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const router = useRouter();
  const pathname = useRouterState({ select: (routerState) => routerState.location.pathname });
  const clerkKey = publishableKeyFromHost(
    typeof window === "undefined" ? "" : window.location.hostname,
    import.meta.env["VITE_CLERK_PUBLISHABLE_KEY"],
  );
  const clerkRouterPush = (to: string) => {
    if (/^https?:\/\//i.test(to)) {
      window.location.assign(to);
      return;
    }
    void router.navigate({ to: to as never });
  };
  const clerkRouterReplace = (to: string) => {
    if (/^https?:\/\//i.test(to)) {
      window.location.replace(to);
      return;
    }
    void router.navigate({ to: to as never, replace: true });
  };

  return (
    <ClerkProvider
      publishableKey={clerkKey}
      proxyUrl={import.meta.env["VITE_CLERK_PROXY_URL"]}
      localization={arSA}
      signInUrl="/sign-in"
      signUpUrl="/sign-up"
      routerPush={clerkRouterPush}
      routerReplace={clerkRouterReplace}
      appearance={{
        variables: {
          colorPrimary: "#20201f",
          colorForeground: "#20201f",
          colorBackground: "#ffffff",
          colorInput: "#f6f5f2",
          colorInputForeground: "#20201f",
          colorMutedForeground: "#77736e",
          colorNeutral: "#20201f",
          borderRadius: "1rem",
        },
      }}
    >
      <QueryClientProvider client={queryClient}>
        <NativeApiAuthentication />
        <I18nProvider>
          <ProfessionProvider>
            <DevelopmentCleanSlateReset />
            <ClerkQueryClientCacheInvalidator />
            <CloudRoleSync />
            <QworxHeaderProvider>
              <RouteAwareQworxHeader pathname={pathname} />
              {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
              <Outlet />
              <DevTestRoleSwitcher />
            </QworxHeaderProvider>
          </ProfessionProvider>
        </I18nProvider>
      </QueryClientProvider>
    </ClerkProvider>
  );
}

function RouteAwareQworxHeader({ pathname }: { pathname: string }) {
  const { isLoaded, isSignedIn } = useAuth();
  const authScreen =
    pathname === "/onboarding" ||
    pathname === "/account-switcher" ||
    pathname === "/dev-test-login" ||
    pathname === "/artisan/join" ||
    pathname === "/sign-in" ||
    pathname.startsWith("/sign-in/") ||
    pathname === "/sign-up" ||
    pathname.startsWith("/sign-up/");
  const hiddenRoute =
    pathname === "/reels" ||
    pathname === "/search" ||
    pathname.startsWith("/orders/track/");
  const publicGallery =
    pathname === "/workshop-gallery" || /^\/suppliers\/[^/]+$/.test(pathname);

  return (
    <QworxHeader
      hidden={
        authScreen ||
        hiddenRoute ||
        ((!isLoaded || !isSignedIn) && !publicGallery)
      }
    />
  );
}

function DevelopmentCleanSlateReset() {
  const { isLoaded, isSignedIn } = useAuth();
  const { signOut } = useClerk();
  const { clearProfession } = useProfession();
  const attempted = useRef(false);

  useEffect(() => {
    if (!import.meta.env.DEV || !isLoaded || typeof window === "undefined") return;
    const storage = window.localStorage;
    if (storage.getItem(devSignOutPendingKey) !== "yes" || attempted.current) return;

    attempted.current = true;
    clearProfession();
    if (!isSignedIn) {
      storage.removeItem(devSignOutPendingKey);
      return;
    }

    void signOut({ redirectUrl: "/onboarding" })
      .then(() => storage.removeItem(devSignOutPendingKey))
      .catch((error: unknown) => {
        console.error("Could not end the current local development session.", error);
      });
  }, [clearProfession, isLoaded, isSignedIn, signOut]);

  return null;
}

function NativeApiAuthentication() {
  const { getToken } = useAuth();

  useEffect(() => {
    if (!isNativeApp) return;
    setAuthTokenGetter(() => getToken());
    return () => setAuthTokenGetter(null);
  }, [getToken]);

  return null;
}

function ClerkQueryClientCacheInvalidator() {
  const { addListener } = useClerk();
  const queryClient = useQueryClient();
  const { clearProfession } = useProfession();
  const previousUserId = useRef<string | null | undefined>(undefined);

  useEffect(() => addListener(({ user }) => {
    const userId = user?.id ?? null;
    if (previousUserId.current !== undefined && previousUserId.current !== userId) {
      queryClient.clear();
      clearProfession();
    }
    previousUserId.current = userId;
  }), [addListener, clearProfession, queryClient]);

  return null;
}

function CloudRoleSync() {
  const { state } = useQworxState();
  const { profession, setProfession } = useProfession();
  const role = state?.profile?.role;
  const specialties = state?.profile?.specialties;
  const specialtiesKey = specialties?.join(",");
  useEffect(() => {
    if (isKnownProfession(role) && role !== profession) {
      setProfession(role as Profession);
    }
    if (role === "worker" && specialtiesKey) {
      saveSpecialties(specialtiesKey.split(",") as Parameters<typeof saveSpecialties>[0]);
    }
  }, [profession, role, setProfession, specialtiesKey]);
  return null;
}
