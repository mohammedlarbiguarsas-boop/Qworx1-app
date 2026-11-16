import { createFileRoute, Outlet, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";

import { useProfession } from "@/lib/profession";

export const Route = createFileRoute("/management")({ component: ManagementLayout });

function ManagementLayout() {
  const { profession, ready } = useProfession();
  const navigate = useNavigate();

  useEffect(() => {
    if (ready && profession !== "workshopOwner") navigate({ to: "/profile" });
  }, [navigate, profession, ready]);

  return ready && profession === "workshopOwner" ? <Outlet /> : null;
}
