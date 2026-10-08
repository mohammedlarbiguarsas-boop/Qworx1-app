import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";

import { ArtisanHomeScreen } from "@/components/ArtisanExperience";
import { useProfession } from "@/lib/profession";

export const Route = createFileRoute("/artisan/")({
  head: () => ({
    meta: [
      { title: "Qworx — Artisan space" },
      { name: "description", content: "Show your furniture craft, portfolio and next workshop opportunities." },
    ],
  }),
  component: ArtisanHomeRoute,
});

function ArtisanHomeRoute() {
  const { profession, ready } = useProfession();
  const navigate = useNavigate();
  useEffect(() => {
    if (ready && profession !== "worker") navigate({ to: profession ? "/" : "/onboarding" });
  }, [navigate, profession, ready]);
  if (!ready || profession !== "worker") return null;
  return <ArtisanHomeScreen />;
}
