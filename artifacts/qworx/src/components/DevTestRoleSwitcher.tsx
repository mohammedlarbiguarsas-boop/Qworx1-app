import { useClerk, useSignIn, useUser } from "@clerk/react";
import { useNavigate } from "@tanstack/react-router";
import { Check, Database, LoaderCircle, UsersRound } from "lucide-react";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { useDevTestLoginStatus, devTestRoles, type DevTestRole } from "@/lib/dev-test-login";
import { createDevTestLogin, seedDevTestData } from "@workspace/api-client-react";

export function DevTestRoleSwitcher() {
  const { user } = useUser();
  const { signOut } = useClerk();
  const { signIn } = useSignIn();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const currentRole = user?.publicMetadata["qworxDevTestRole"];
  const isDevTestUser =
    import.meta.env.DEV &&
    typeof currentRole === "string" &&
    devTestRoles.some((role) => role.id === currentRole);
  const { data: status } = useDevTestLoginStatus(isDevTestUser);
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState<DevTestRole | "seed" | null>(null);
  const [message, setMessage] = useState("");

  if (!status?.enabled || !isDevTestUser) return null;

  const switchRole = async (role: DevTestRole) => {
    if (!signIn || pending) return;
    setPending(role);
    setMessage("");
    try {
      const { ticket } = await createDevTestLogin({ role });
      await signOut();
      const result = await signIn.ticket({ ticket });
      if (result.error) throw result.error;
      if (signIn.status !== "complete") throw new Error("Test sign-in did not complete.");
      const finalized = await signIn.finalize();
      if (finalized.error) throw finalized.error;
      queryClient.clear();
      setOpen(false);
      await navigate({ to: "/", replace: true });
    } catch {
      setMessage("تعذّر تبديل حساب الاختبار. أعد المحاولة.");
    } finally {
      setPending(null);
    }
  };

  const seedData = async () => {
    if (pending) return;
    setPending("seed");
    setMessage("");
    try {
      const body = await seedDevTestData();
      await queryClient.invalidateQueries();
      setMessage(body.message);
    } catch {
      setMessage("تعذّر تجهيز بيانات الاختبار. أعد المحاولة.");
    } finally {
      setPending(null);
    }
  };

  const activeRole = devTestRoles.find((role) => role.id === currentRole);

  return (
    <aside
      dir="rtl"
      className="fixed right-3 z-[70] flex flex-col items-end gap-2"
      style={{ bottom: "calc(env(safe-area-inset-bottom, 0px) + 5.5rem)" }}
      data-testid="dev-test-role-switcher"
    >
      {open ? (
        <section className="w-64 rounded-2xl border border-border bg-card p-3 shadow-xl">
          <h2 className="px-2 pb-2 text-sm font-extrabold">حسابات الاختبار</h2>
          <div className="space-y-1">
            {devTestRoles.map((role) => {
              const selected = role.id === currentRole;
              return (
                <button
                  key={role.id}
                  type="button"
                  disabled={pending !== null}
                  onClick={() => void switchRole(role.id)}
                  className={`flex min-h-11 w-full items-center gap-2 rounded-xl px-3 text-sm font-bold disabled:opacity-60 ${
                    selected ? "bg-primary/10 text-primary" : "hover:bg-muted"
                  }`}
                >
                  <span aria-hidden="true">{role.icon}</span>
                  <span className="flex-1 text-start">{role.label}</span>
                  {selected ? <Check className="size-4" /> : null}
                  {pending === role.id ? <LoaderCircle className="size-4 animate-spin" /> : null}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            disabled={pending !== null}
            onClick={() => void seedData()}
            className="mt-2 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-border px-3 text-xs font-bold hover:bg-muted disabled:opacity-60"
          >
            {pending === "seed" ? (
              <LoaderCircle className="size-4 animate-spin" />
            ) : (
              <Database className="size-4" />
            )}
            تجهيز بيانات الاختبار
          </button>
          {message ? (
            <p role="status" className="mt-2 px-2 text-xs leading-5 text-muted-foreground">
              {message}
            </p>
          ) : null}
        </section>
      ) : null}
      <button
        type="button"
        aria-label={open ? "إغلاق حسابات الاختبار" : "تبديل حساب الاختبار"}
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="flex min-h-12 items-center gap-2 rounded-full border border-border bg-card px-4 text-sm font-extrabold text-foreground shadow-lg"
      >
        <UsersRound className="size-4" />
        {activeRole?.label || "اختبار"}
      </button>
    </aside>
  );
}
