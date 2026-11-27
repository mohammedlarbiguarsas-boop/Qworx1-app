import { createFileRoute } from "@tanstack/react-router";

import { ClerkAuthScreen, validateClerkAuthSearch } from "@/components/ClerkAuthFlow";

export const Route = createFileRoute("/sign-up/")({
  validateSearch: validateClerkAuthSearch,
  component: SignUpPage,
});

function SignUpPage() {
  const { returnTo, oauthError } = Route.useSearch();
  return <ClerkAuthScreen mode="signUp" returnTo={returnTo} oauthError={oauthError} />;
}
