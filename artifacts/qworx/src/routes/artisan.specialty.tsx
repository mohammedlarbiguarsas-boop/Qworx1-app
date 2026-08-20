import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";

import { ArtisanSpecialtyScreen } from "@/components/ArtisanExperience";
import { useProfession } from "@/lib/profession";

export const Route = createFileRoute("/artisan/specialty")({
  head: () => ({
    meta: [
      { title: "Choose your specialty — Qworx" },
      { name: "description", content: "Choose the furniture crafts you want to offer on Qworx." },
    ],
  }),
  component: ArtisanSpecialtyRoute,
});

function ArtisanSpecialtyRoute() {
  const { profession, ready } = useProfession();
  const navigate = useNavigate();
  useEffect(() => {
    if (ready && profession !== "worker") navigate({ to: profession ? "/" : "/onboarding" });
  }, [navigate, profession, ready]);
  if (!ready || profession !== "worker") return null;
  return <ArtisanSpecialtyScreen />;
}