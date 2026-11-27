import { createFileRoute } from "@tanstack/react-router";

import { ClerkAuthScreen, validateClerkAuthSearch } from "@/components/ClerkAuthFlow";

export const Route = createFileRoute("/sign-in/")({
  validateSearch: validateClerkAuthSearch,
  component: SignInPage,
});

function SignInPage() {
  const { returnTo, oauthError } = Route.useSearch();
  return <ClerkAuthScreen mode="signIn" returnTo={returnTo} oauthError={oauthError} />;
}
