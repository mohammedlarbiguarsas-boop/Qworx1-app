import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";

import { ArtisanOpportunitiesScreen } from "@/components/ArtisanExperience";
import { useProfession } from "@/lib/profession";

export const Route = createFileRoute("/artisan/opportunities/")({
  head: () => ({
    meta: [
      { title: "My Opportunities — Qworx Artisan" },
      { name: "description", content: "Find furniture workshops looking for skilled artisans." },
    ],
  }),
  component: ArtisanOpportunitiesIndexRoute,
});

function ArtisanOpportunitiesIndexRoute() {
  const { profession, ready } = useProfession();
  const navigate = useNavigate();
  useEffect(() => {
    if (ready && profession !== "worker") navigate({ to: profession ? "/" : "/onboarding" });
  }, [navigate, profession, ready]);
  if (!ready || profession !== "worker") return null;
  return <ArtisanOpportunitiesScreen />;
}
