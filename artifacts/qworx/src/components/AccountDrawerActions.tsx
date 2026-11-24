import { useNavigate } from "@tanstack/react-router";
import { LogOut, UsersRound } from "lucide-react";

export function AccountDrawerActions({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate();

  const openProfessionSwitcher = () => {
    onClose();
    void navigate({
      to: "/onboarding",
      search: { changeProfession: true },
    });
  };

  return (
    <footer className="mt-auto shrink-0 space-y-2 border-t border-border bg-[#FFF7ED] px-1 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3">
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
