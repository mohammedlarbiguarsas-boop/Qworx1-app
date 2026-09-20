import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";

import { ArtisanWorkScreen } from "@/components/ArtisanExperience";
import { useProfession } from "@/lib/profession";

export const Route = createFileRoute("/artisan/work")({
  head: () => ({
    meta: [
      { title: "My Work — Qworx Artisan" },
      { name: "description", content: "View your furniture craft portfolio." },
    ],
  }),
  component: ArtisanWorkRoute,
});

function ArtisanWorkRoute() {
  const { profession, ready } = useProfession();
  const navigate = useNavigate();

  useEffect(() => {
    if (ready && profession !== "worker") navigate({ to: profession ? "/" : "/onboarding" });
  }, [navigate, profession, ready]);

  if (!ready || profession !== "worker") return null;
  return <ArtisanWorkScreen />;
}