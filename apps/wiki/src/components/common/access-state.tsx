import { Link } from "@tanstack/react-router";
import { KeyRound, LogIn, ShieldAlert } from "lucide-react";
import { useDiscordSignIn } from "@lootlog/client/auth-session";
import { Button } from "@lootlog/ui/components/button";
import { ButtonLoadingContent } from "@lootlog/ui/components/button-loading-content";
import { PageState } from "@lootlog/ui/components/page-state";
import { useWikiContext } from "@/contexts/wiki-context";
import {
  CENTERED_PAGE_STATE_CLASS,
  CenteredPageState,
} from "./centered-page-state";
import { t } from "@/i18n/messages";

type AccessStateProps = {
  isSignedIn: boolean;
  signedOutDescription: string;
  forbiddenDescription: string;
};

export function AccessState({
  isSignedIn,
  signedOutDescription,
  forbiddenDescription,
}: AccessStateProps) {
  const { config, authClient } = useWikiContext();
  const signIn = useDiscordSignIn(authClient);

  if (isSignedIn) {
    return (
      <CenteredPageState>
        <PageState
          className={CENTERED_PAGE_STATE_CLASS}
          icon={<ShieldAlert />}
          title={t("status.forbiddenTitle")}
          description={forbiddenDescription}
        >
          <Button nativeButton={false} render={<Link to="/" />}>
            {t("status.backHome")}
          </Button>
        </PageState>
      </CenteredPageState>
    );
  }

  return (
    <CenteredPageState>
      <PageState
        className={CENTERED_PAGE_STATE_CLASS}
        icon={<KeyRound />}
        title={t("status.signInTitle")}
        description={
          signIn.hasError ? t("userMenu.signInFailed") : signedOutDescription
        }
      >
        <Button
          type="button"
          disabled={signIn.isPending}
          onClick={() =>
            void signIn.signIn({
              callbackURL: window.location.href,
              webOrigin: config.webAppUrl,
            })
          }
        >
          <ButtonLoadingContent loading={signIn.isPending}>
            <LogIn aria-hidden="true" />
            {t("userMenu.signIn")}
          </ButtonLoadingContent>
        </Button>
      </PageState>
    </CenteredPageState>
  );
}
