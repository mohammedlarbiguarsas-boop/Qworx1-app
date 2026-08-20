import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";

import { ArtisanProfileScreen } from "@/components/ArtisanExperience";
import { useProfession } from "@/lib/profession";

export const Route = createFileRoute("/artisan/profile")({
  head: () => ({
    meta: [
      { title: "My Profile — Qworx Artisan" },
      { name: "description", content: "Your artisan profile, skills and furniture portfolio." },
    ],
  }),
  component: ArtisanProfileRoute,
});

function ArtisanProfileRoute() {
  const { profession, ready } = useProfession();
  const navigate = useNavigate();
  useEffect(() => {
    if (ready && profession !== "worker") navigate({ to: profession ? "/" : "/onboarding" });
  }, [navigate, profession, ready]);
  if (!ready || profession !== "worker") return null;
  return <ArtisanProfileScreen />;
}