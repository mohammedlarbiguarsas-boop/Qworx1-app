import { Link } from "@tanstack/react-router";

import { useDevTestLoginStatus } from "@/lib/dev-test-login";

export function DevTestLoginEntry() {
  const { data } = useDevTestLoginStatus();
  if (!data?.enabled) return null;

  return (
    <Link
      to="/dev-test-login"
      className="mt-5 flex min-h-11 items-center justify-center rounded-xl border border-dashed border-border px-4 text-sm font-semibold text-muted-foreground hover:bg-muted"
    >
      دخول اختبار الأدوار الأربعة
    </Link>
  );
}
