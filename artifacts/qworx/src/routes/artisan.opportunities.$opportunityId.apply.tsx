import { createFileRoute, useNavigate, useParams } from "@tanstack/react-router";
import { useEffect } from "react";

import { ArtisanOpportunityApplicationScreen } from "@/components/ArtisanExperience";
import { useProfession } from "@/lib/profession";

export const Route = createFileRoute("/artisan/opportunities/$opportunityId/apply")({
  head: () => ({
    meta: [
      { title: "Apply for an opportunity — Qworx Artisan" },
      { name: "description", content: "Send a prototype application to a workshop." },
    ],
  }),
  component: ArtisanOpportunityApplicationRoute,
});

function ArtisanOpportunityApplicationRoute() {
  const { profession, ready } = useProfession();
  const navigate = useNavigate();
  const { opportunityId } = useParams({ from: "/artisan/opportunities/$opportunityId/apply" });

  useEffect(() => {
    if (ready && profession !== "worker") navigate({ to: profession ? "/" : "/onboarding" });
  }, [navigate, profession, ready]);

  if (!ready || profession !== "worker") return null;
  return <ArtisanOpportunityApplicationScreen opportunityId={opportunityId} />;
}
