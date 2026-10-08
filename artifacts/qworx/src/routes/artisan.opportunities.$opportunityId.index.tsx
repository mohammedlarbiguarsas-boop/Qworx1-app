import { createFileRoute, useNavigate, useParams } from "@tanstack/react-router";
import { useEffect } from "react";

import { ArtisanOpportunityDetailsScreen } from "@/components/ArtisanExperience";
import { useProfession } from "@/lib/profession";

export const Route = createFileRoute("/artisan/opportunities/$opportunityId/")({
  head: () => ({
    meta: [
      { title: "Opportunity details — Qworx Artisan" },
      { name: "description", content: "View a workshop opportunity for artisans." },
    ],
  }),
  component: ArtisanOpportunityDetailsIndexRoute,
});

function ArtisanOpportunityDetailsIndexRoute() {
  const { profession, ready } = useProfession();
  const navigate = useNavigate();
  const { opportunityId } = useParams({ from: "/artisan/opportunities/$opportunityId/" });

  useEffect(() => {
    if (ready && profession !== "worker") navigate({ to: profession ? "/" : "/onboarding" });
  }, [navigate, profession, ready]);

  if (!ready || profession !== "worker") return null;
  return <ArtisanOpportunityDetailsScreen opportunityId={opportunityId} />;
}
