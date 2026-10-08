import { createFileRoute, Outlet } from "@tanstack/react-router";

export const Route = createFileRoute("/artisan/opportunities")({
  component: ArtisanOpportunitiesLayout,
});

function ArtisanOpportunitiesLayout() {
  return <Outlet />;
}