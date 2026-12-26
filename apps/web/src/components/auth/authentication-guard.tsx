import { ThemeLoadingArt } from "@/themes/adapters";
import { useAuthScopes } from "@/hooks/api/use-auth-scopes";
import { useDiscordSignIn } from "@lootlog/client/auth-session";
import { authClient } from "@/lib/auth-client";
import { useAuthRecoveryStore } from "@/store/auth-recovery.store";
import { isReauthenticationError } from "@/lib/api-reauthentication";
import { DISCORD_AUTH_SCOPES } from "@lootlog/schema/discord";
import { LoaderCircle } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AuthenticationRecovery } from "./authentication-recovery";

type Props = {
  children: React.ReactNode;
};

export const AuthenticationGuard = ({ children }: Props) => {
  const {
    data: scopes,
    error,
    isError,
    isPending,
    isFetching,
    refetch,
  } = useAuthScopes();

  const authFailure = useAuthRecoveryStore((state) => state.failure);

  const {
    signIn,
    isPending: reauthenticationPending,
    hasError: hasSignInError,
  } = useDiscordSignIn(authClient);

  const { t } = useTranslation();

  const hasRequiredScopes = DISCORD_AUTH_SCOPES.every((scope) =>
    scopes?.includes(scope),
  );

  const handleLoginAction = () =>
    signIn({
      callbackURL: window.location.href,
      webOrigin: window.location.origin,
      scopes: DISCORD_AUTH_SCOPES,
    });

  if (isPending && !authFailure) {
    return (
      <div className="flex h-64 items-center justify-center">
        <span role="status" aria-label={t("auth.loading")}>
          <ThemeLoadingArt>
            <LoaderCircle
              aria-hidden="true"
              className="size-8 animate-spin text-muted-foreground"
            />
          </ThemeLoadingArt>
        </span>
      </div>
    );
  }

  if (hasRequiredScopes && !authFailure) {
    return children;
  }

  const requiresReauthentication =
    authFailure !== null || !isError || isReauthenticationError(error);

  if (requiresReauthentication) {
    return (
      <AuthenticationRecovery
        actionError={hasSignInError ? t("auth.signin.failed") : undefined}
        actionPending={reauthenticationPending}
        mode="reauth"
        onAction={() => void handleLoginAction()}
      />
    );
  }

  return (
    <AuthenticationRecovery
      actionPending={isFetching}
      mode="retry"
      onAction={() => void refetch()}
    />
  );
};
