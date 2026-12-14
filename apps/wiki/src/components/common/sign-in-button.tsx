import { LogIn } from "lucide-react";
import { Button } from "@lootlog/ui/components/button";
import { ButtonLoadingContent } from "@lootlog/ui/components/button-loading-content";
import { ErrorNotice } from "@lootlog/ui/components/error-notice";
import { useWikiSignIn } from "@/hooks/use-wiki-sign-in";
import { t } from "@/i18n/messages";

export function SignInButton() {
  const signIn = useWikiSignIn();

  return (
    <>
      {signIn.hasError ? (
        <ErrorNotice>{t("userMenu.signInFailed")}</ErrorNotice>
      ) : null}
      <Button type="button" disabled={signIn.isPending} onClick={signIn.start}>
        <ButtonLoadingContent loading={signIn.isPending}>
          <LogIn aria-hidden="true" />
          {t("userMenu.signIn")}
        </ButtonLoadingContent>
      </Button>
    </>
  );
}
