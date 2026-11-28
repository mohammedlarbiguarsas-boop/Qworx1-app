import { useClerk, useUser } from "@clerk/react";
import { Link, useNavigate } from "@tanstack/react-router";
import { House, LogOut, UsersRound } from "lucide-react";
import { useState } from "react";

import { useProfession } from "@/lib/profession";
import { useDevTestLoginStatus } from "@/lib/dev-test-login";

export function AccountDrawerActions({
  onClose,
  hideHome = false,
}: {
  onClose: () => void;
  hideHome?: boolean;
}) {
  const navigate = useNavigate();
  const { signOut } = useClerk();
  const { user } = useUser();
  const { clearProfession } = useProfession();
  const [logoutError, setLogoutError] = useState("");
  const isDevTestUser =
    import.meta.env.DEV && typeof user?.publicMetadata["qworxDevTestRole"] === "string";
  const { data: devTestStatus } = useDevTestLoginStatus(isDevTestUser);

  const openAccountSwitcher = () => {
    onClose();
    void navigate({ to: "/account-switcher" });
  };

  const logout = async () => {
    setLogoutError("");
    try {
      await signOut({ redirectUrl: "/onboarding" });
      clearProfession();
      onClose();
    } catch {
      setLogoutError("تعذر تسجيل الخروج. حاول مرة أخرى.");
    }
  };

  return (
    <footer className="mt-auto shrink-0 space-y-2 border-t border-border bg-[#FFF7ED] px-1 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3">
      {!hideHome ? (
        <Link
          to="/"
          onClick={onClose}
          data-testid="link-drawer-home"
          className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-start text-sm font-semibold hover:bg-surface"
        >
          <House className="size-4" />
          العودة إلى الرئيسية
        </Link>
      ) : null}
      {devTestStatus?.enabled ? (
        <Link
          to="/dev-test-login"
          onClick={onClose}
          className="flex w-full items-center gap-3 rounded-xl border border-dashed border-border px-3 py-3 text-start text-sm font-bold text-foreground hover:bg-surface"
        >
          <UsersRound className="size-4" />
          تبديل دور الاختبار
        </Link>
      ) : null}
      <button
        type="button"
        onClick={openAccountSwitcher}
        data-testid="button-switch-account"
        className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-start text-sm font-semibold hover:bg-surface"
      >
        <UsersRound className="size-4" />
        تبديل الحساب
      </button>
      <button
        type="button"
        onClick={() => void logout()}
        data-testid="button-logout"
        className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-start text-sm font-semibold text-destructive hover:bg-destructive/5"
      >
        <LogOut className="size-4" />
        تسجيل الخروج
      </button>
      {logoutError ? (
        <p role="alert" className="px-3 text-xs text-destructive">
          {logoutError}
        </p>
      ) : null}
    </footer>
  );
}
