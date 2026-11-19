import { useNavigate } from "@tanstack/react-router";
import { useAuth } from "@clerk/react";
import { LogOut, UsersRound } from "lucide-react";

export function AccountDrawerActions({ onClose }: { onClose: () => void }) {
  const { isSignedIn } = useAuth();
  const navigate = useNavigate();

  if (!isSignedIn) return null;

  const openProfessionSwitcher = () => {
    onClose();
    void navigate({
      to: "/onboarding",
      search: { changeProfession: true },
    });
  };

  return (
    <footer className="mt-6 space-y-2 border-t border-border pt-4">
      <button
        type="button"
        onClick={openProfessionSwitcher}
        data-testid="button-switch-account"
        className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-start text-sm font-semibold hover:bg-surface"
      >
        <UsersRound className="size-4" />
        تبديل الحساب
      </button>
      <button
        type="button"
        onClick={openProfessionSwitcher}
        data-testid="button-logout"
        className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-start text-sm font-semibold text-destructive hover:bg-destructive/5"
      >
        <LogOut className="size-4" />
        تسجيل الخروج
      </button>
    </footer>
  );
}
