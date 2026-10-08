import { createFileRoute, Outlet } from "@tanstack/react-router";

export const Route = createFileRoute("/artisan/opportunities/$opportunityId")({
  component: ArtisanOpportunityDetailsLayout,
});

function ArtisanOpportunityDetailsLayout() {
  return <Outlet />;
}