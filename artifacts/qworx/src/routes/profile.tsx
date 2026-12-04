import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";

import { ProfessionalProfileSystem } from "@/components/ProfessionalProfileSystem";
import { useProfession } from "@/lib/profession";

export const Route = createFileRoute("/profile")({
  head: () => ({
    meta: [
      { title: "الملف الشخصي — Qworx" },
      { name: "description", content: "Manage your professional Qworx profile and work network." },
    ],
  }),
  component: ProfileScreen,
});

function ProfileScreen() {
  const { profession, ready } = useProfession();
  const navigate = useNavigate();
  useEffect(() => {
    if (ready && profession === "worker") navigate({ to: "/artisan/profile" });
  }, [navigate, profession, ready]);

  return <ProfessionalProfileSystem />;
}
