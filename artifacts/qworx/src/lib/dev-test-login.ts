import { useEffect, useState } from "react";

export const devTestRoles = [
  { id: "workshopOwner", label: "صاحب ورشة", icon: "🛋" },
  { id: "sewing", label: "صاحب ورشة خياطة", icon: "🧵" },
  { id: "showroom", label: "معرض بيع", icon: "🪑" },
  { id: "customer", label: "زبون", icon: "👤" },
  { id: "supplier", label: "المورّد", icon: "🏪" },
  { id: "transporter", label: "الناقل", icon: "🚚" },
  { id: "worker", label: "الحرفي", icon: "🧵" },
] as const;

export type DevTestRole = (typeof devTestRoles)[number]["id"];

type DevTestLoginStatus = { enabled: boolean };

export function useDevTestLoginStatus(enabled = true) {
  const shouldCheck = import.meta.env.DEV && enabled;
  const [data, setData] = useState<DevTestLoginStatus | undefined>();
  const [isLoading, setIsLoading] = useState(shouldCheck);
  const [isError, setIsError] = useState(false);

  useEffect(() => {
    if (!shouldCheck) {
      setData({ enabled: false });
      setIsLoading(false);
      setIsError(false);
      return;
    }

    const controller = new AbortController();
    setIsLoading(true);
    setIsError(false);

    void fetch("/api/qworx/dev-test-login/status", {
      signal: controller.signal,
      headers: { Accept: "application/json" },
    })
      .then(async (response) => {
        if (!response.ok) throw new Error("Development test login status is unavailable.");
        return (await response.json()) as DevTestLoginStatus;
      })
      .then((status) => {
        setData(status);
        setIsLoading(false);
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setData({ enabled: false });
        setIsError(true);
        setIsLoading(false);
      });

    return () => controller.abort();
  }, [shouldCheck]);

  return { data, isLoading, isError };
}
