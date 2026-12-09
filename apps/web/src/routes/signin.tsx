import { createFileRoute, redirect } from "@tanstack/react-router";
import { InfrastructureStatusBanner } from "@/components/common/infrastructure-status-banner";
import { SignIn } from "@/features/signin/signin";
import { signinRedirectPath } from "@/features/signin/signin-redirect-path";
import { sessionQueryOptions } from "@/hooks/auth/use-session-query";
import { SigninPageSkeleton } from "@/features/signin/signin-page-skeleton";
import { restoreLastOrganization } from "@/lib/router/restore-last-organization";
import { withRouteLoaderCancellation } from "@/lib/router/route-errors";

import { Schema } from "effect";
import { optionalOrUndefined } from "@lootlog/schema/stored-value";

const decodeSigninSearch = Schema.decodeUnknownSync(
  Schema.Struct({
    error: optionalOrUndefined(Schema.String),
    redirect: optionalOrUndefined(Schema.String),
  }),
);

function SignInPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <InfrastructureStatusBanner />
      <SignIn />
    </div>
  );
}

export const Route = createFileRoute("/signin")({
  staticData: {
    navigation: ({ t }) => ({ label: t("common.documentTitle.signin") }),
  },
  component: SignInPage,
  pendingComponent: SigninPageSkeleton,
  validateSearch: decodeSigninSearch,
  beforeLoad: async ({ context, search, preload, abortController }) => {
    if (search.error !== undefined)
      throw redirect({
        to: "/signin/error",
        search: {
          error: search.error,
          retry: signinRedirectPath(search.redirect),
        },
        replace: true,
      });

    const session = await withRouteLoaderCancellation(abortController, () =>
      context.queryClient.fetchQuery(sessionQueryOptions),
    );

    if (session?.data?.session) {
      const redirectPath = signinRedirectPath(search.redirect);

      if (redirectPath) {
        throw redirect({ to: redirectPath, replace: true });
      }

      const guildId = preload
        ? null
        : await restoreLastOrganization({
            queryClient: context.queryClient,
            userId: session.data.user.id,
            abortController,
          });

      if (abortController.signal.aborted) return;

      if (guildId) {
        throw redirect({
          to: "/$guildId",
          params: { guildId },
          replace: true,
        });
      }

      throw redirect({
        to: "/@me",
        replace: true,
        state: { restoreFallback: true },
      });
    }
  },
});
