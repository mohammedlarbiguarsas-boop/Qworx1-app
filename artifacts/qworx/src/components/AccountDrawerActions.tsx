import { useNavigate } from "@tanstack/react-router";
import { useAuth, useClerk, useSessionList } from "@clerk/react";
import { Check, LogOut, UserRound, UsersRound } from "lucide-react";
import { useState } from "react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useI18n } from "@/lib/i18n";
import { useProfession } from "@/lib/profession";

export function AccountDrawerActions({ onClose }: { onClose: () => void }) {
  const { dir } = useI18n();
  const { isSignedIn, sessionId } = useAuth();
  const { isLoaded: sessionsLoaded, sessions, setActive } = useSessionList();
  const { openSignIn, signOut } = useClerk();
  const { clearProfession } = useProfession();
  const navigate = useNavigate();
  const [accountSwitchOpen, setAccountSwitchOpen] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [switchingSessionId, setSwitchingSessionId] = useState("");
  const [authActionError, setAuthActionError] = useState("");

  const sortedSessions = [...(sessions ?? [])].sort(
    (first, second) => Number(second.id === sessionId) - Number(first.id === sessionId),
  );

  const switchAccount = async (targetSessionId: string) => {
    if (!sessionsLoaded || !setActive) return;
    setAuthActionError("");
    if (targetSessionId === sessionId) {
      setAccountSwitchOpen(false);
      onClose();
      return;
    }
    setSwitchingSessionId(targetSessionId);
    try {
      await setActive({ session: targetSessionId });
      setAccountSwitchOpen(false);
      onClose();
      navigate({ to: "/" });
    } catch {
      setAuthActionError("تعذر تبديل الحساب. حاول مرة أخرى.");
    } finally {
      setSwitchingSessionId("");
    }
  };

  const addAnotherAccount = () => {
    setAccountSwitchOpen(false);
    onClose();
    openSignIn();
  };

  const confirmSignOut = async () => {
    setAuthActionError("");
    try {
      await signOut({ redirectUrl: "/onboarding" });
      clearProfession();
    } catch {
      setAuthActionError("تعذر تسجيل الخروج. تحقق من الاتصال ثم حاول مجدداً.");
    }
  };

  if (!isSignedIn) return null;

  return (
    <>
      <footer className="mt-6 space-y-2 border-t border-border pt-4">
        {authActionError && !accountSwitchOpen && !logoutConfirmOpen && (
          <p
            role="alert"
            data-testid="status-auth-action-error"
            className="px-3 text-xs text-destructive"
          >
            {authActionError}
          </p>
        )}
        <button
          type="button"
          onClick={() => {
            setAuthActionError("");
            setAccountSwitchOpen(true);
          }}
          data-testid="button-switch-account"
          className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-start text-sm font-semibold hover:bg-surface"
        >
          <UsersRound className="size-4" />
          تبديل الحساب
        </button>
        <button
          type="button"
          onClick={() => {
            setAuthActionError("");
            setLogoutConfirmOpen(true);
          }}
          data-testid="button-logout"
          className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-start text-sm font-semibold text-destructive hover:bg-destructive/5"
        >
          <LogOut className="size-4" />
          تسجيل الخروج
        </button>
      </footer>

      <Dialog open={accountSwitchOpen} onOpenChange={setAccountSwitchOpen}>
        <DialogContent dir={dir} className="max-h-[85dvh] max-w-sm overflow-y-auto rounded-2xl">
          <DialogHeader className="text-right">
            <DialogTitle>تبديل الحساب</DialogTitle>
            <DialogDescription>اختر حساباً محفوظاً أو سجّل الدخول بحساب آخر.</DialogDescription>
          </DialogHeader>
          {authActionError && (
            <p role="alert" className="text-sm text-destructive">
              {authActionError}
            </p>
          )}
          {!sessionsLoaded ? (
            <p className="text-sm text-muted-foreground">جارٍ تحميل الحسابات…</p>
          ) : (
            <div className="space-y-2">
              {sortedSessions.map((session) => {
                const account = session.user;
                const email = account?.primaryEmailAddress?.emailAddress;
                const name = account?.fullName || account?.username || email || "حساب محفوظ";
                const isCurrent = session.id === sessionId;
                return (
                  <button
                    key={session.id}
                    type="button"
                    onClick={() => void switchAccount(session.id)}
                    disabled={!!switchingSessionId}
                    data-testid={`button-select-account-${session.id}`}
                    className="flex w-full items-center gap-3 rounded-xl border border-border p-3 text-start hover:bg-surface disabled:opacity-60"
                  >
                    {account?.imageUrl ? (
                      <img
                        src={account.imageUrl}
                        alt=""
                        className="size-10 rounded-full object-cover"
                      />
                    ) : (
                      <span className="flex size-10 items-center justify-center rounded-full bg-surface">
                        <UserRound className="size-4" />
                      </span>
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-bold">{name}</span>
                      <span className="block text-xs text-muted-foreground">
                        {email && email !== name
                          ? email
                          : isCurrent
                            ? "الحساب الحالي"
                            : "اضغط للتبديل"}
                      </span>
                    </span>
                    {isCurrent ? <Check className="size-4 text-emerald-700" /> : null}
                  </button>
                );
              })}
            </div>
          )}
          <button
            type="button"
            onClick={addAnotherAccount}
            data-testid="button-add-account"
            className="w-full rounded-xl bg-foreground px-4 py-3 text-sm font-bold text-background"
          >
            تسجيل الدخول بحساب آخر
          </button>
        </DialogContent>
      </Dialog>

      <AlertDialog open={logoutConfirmOpen} onOpenChange={setLogoutConfirmOpen}>
        <AlertDialogContent dir={dir} className="max-w-sm rounded-2xl">
          <AlertDialogHeader className="text-right">
            <AlertDialogTitle>تسجيل الخروج؟</AlertDialogTitle>
            <AlertDialogDescription>هل أنت متأكد من تسجيل الخروج؟</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-row-reverse">
            <AlertDialogCancel data-testid="button-cancel-logout">إلغاء</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => void confirmSignOut()}
              data-testid="button-confirm-logout"
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              تأكيد تسجيل الخروج
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
