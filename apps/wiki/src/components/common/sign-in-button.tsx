import { LogIn } from "lucide-react";
import { useDiscordSignIn } from "@lootlog/client/auth-session";
import { Button } from "@lootlog/ui/components/button";
import { ButtonLoadingContent } from "@lootlog/ui/components/button-loading-content";
import { ErrorNotice } from "@lootlog/ui/components/error-notice";
import { useWikiContext } from "@/contexts/wiki-context";
import { t } from "@/i18n/messages";

export function SignInButton() {
  const { config, authClient } = useWikiContext();
  const signIn = useDiscordSignIn(authClient);

  return (
    <>
      {signIn.hasError ? (
        <ErrorNotice>{t("userMenu.signInFailed")}</ErrorNotice>
      ) : null}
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
    </>
  );
}
