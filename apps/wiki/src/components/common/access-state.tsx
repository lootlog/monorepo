import { Link } from "@tanstack/react-router";
import { KeyRound, ShieldAlert } from "lucide-react";
import { Button } from "@lootlog/ui/components/button";
import { PageState } from "@lootlog/ui/components/page-state";
import {
  CENTERED_PAGE_STATE_CLASS,
  CenteredPageState,
} from "./centered-page-state";
import { t } from "@/i18n/messages";
import { SignInButton } from "./sign-in-button";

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
        description={signedOutDescription}
      >
        <SignInButton />
      </PageState>
    </CenteredPageState>
  );
}
