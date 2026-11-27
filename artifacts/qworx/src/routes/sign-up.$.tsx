import { createFileRoute, useRouterState } from "@tanstack/react-router";

import {
  ClerkAuthScreen,
  ClerkSsoCallback,
  validateClerkAuthSearch,
} from "@/components/ClerkAuthFlow";

export const Route = createFileRoute("/sign-up/$")({
  validateSearch: validateClerkAuthSearch,
  component: SignUpSubroute,
});

function SignUpSubroute() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const { returnTo, oauthError, error, errorDescription } = Route.useSearch();
  if (pathname === "/sign-up/sso-callback") {
    return (
      <ClerkSsoCallback
        mode="signUp"
        requestedReturnTo={returnTo}
        providerError={error}
        providerErrorDescription={errorDescription}
      />
    );
  }
  return <ClerkAuthScreen mode="signUp" returnTo={returnTo} oauthError={oauthError} />;
}
