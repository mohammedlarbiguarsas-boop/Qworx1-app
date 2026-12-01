import { createFileRoute, Outlet, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";

import { useProfession } from "@/lib/profession";

export const Route = createFileRoute("/management")({ component: ManagementLayout });

function ManagementLayout() {
  const { profession, ready } = useProfession();
  const navigate = useNavigate();
  const allowed = profession === "workshopOwner" || profession === "sewing";

  useEffect(() => {
    if (ready && !allowed) navigate({ to: "/profile" });
  }, [allowed, navigate, ready]);

  return ready && allowed ? <Outlet /> : null;
}
