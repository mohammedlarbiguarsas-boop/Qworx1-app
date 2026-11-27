import { createFileRoute, useRouterState } from "@tanstack/react-router";

import {
  ClerkAuthScreen,
  ClerkSsoCallback,
  validateClerkAuthSearch,
} from "@/components/ClerkAuthFlow";

export const Route = createFileRoute("/sign-in/$")({
  validateSearch: validateClerkAuthSearch,
  component: SignInSubroute,
});

function SignInSubroute() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const { returnTo, oauthError, error, errorDescription } = Route.useSearch();
  if (pathname === "/sign-in/sso-callback") {
    return (
      <ClerkSsoCallback
        mode="signIn"
        requestedReturnTo={returnTo}
        providerError={error}
        providerErrorDescription={errorDescription}
      />
    );
  }
  return <ClerkAuthScreen mode="signIn" returnTo={returnTo} oauthError={oauthError} />;
}
