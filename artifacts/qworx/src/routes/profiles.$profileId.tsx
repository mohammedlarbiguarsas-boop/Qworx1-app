import { createFileRoute } from "@tanstack/react-router";

import { ProfessionalProfileSystem } from "@/components/ProfessionalProfileSystem";

export const Route = createFileRoute("/profiles/$profileId")({
  validateSearch: (search: Record<string, unknown>): { role?: string } =>
    typeof search["role"] === "string" ? { role: search["role"] } : {},
  component: PublicProfile,
});

function PublicProfile() {
  const { profileId } = Route.useParams();
  const { role } = Route.useSearch();
  return <ProfessionalProfileSystem profileId={profileId} {...(role ? { authorRole: role } : {})} publicView />;
}
