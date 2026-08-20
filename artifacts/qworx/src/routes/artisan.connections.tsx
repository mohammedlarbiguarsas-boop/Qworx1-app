import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";

import { ArtisanConnectionsScreen } from "@/components/ArtisanExperience";
import { useProfession } from "@/lib/profession";

export const Route = createFileRoute("/artisan/connections")({
  head: () => ({
    meta: [
      { title: "My Connections — Qworx Artisan" },
      { name: "description", content: "Keep up with furniture workshops and artisans in your professional circle." },
    ],
  }),
  component: ArtisanConnectionsRoute,
});

function ArtisanConnectionsRoute() {
  const { profession, ready } = useProfession();
  const navigate = useNavigate();
  useEffect(() => {
    if (ready && profession !== "worker") navigate({ to: profession ? "/" : "/onboarding" });
  }, [navigate, profession, ready]);
  if (!ready || profession !== "worker") return null;
  return <ArtisanConnectionsScreen />;
}