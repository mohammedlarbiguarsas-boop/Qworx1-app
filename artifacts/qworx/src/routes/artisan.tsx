import { createFileRoute, Outlet } from "@tanstack/react-router";

export const Route = createFileRoute("/artisan")({
  component: ArtisanLayout,
});

function ArtisanLayout() {
  return <Outlet />;
}