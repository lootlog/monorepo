import {
  Link,
  useRouter,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { PortalError } from "@lootlog/ui/components/portal-error";
import {
  CENTERED_PAGE_STATE_CLASS,
  CenteredPageState,
} from "@/components/common/centered-page-state";
import { t } from "@/i18n/messages";

export function WikiError({ reset }: ErrorComponentProps) {
  const router = useRouter();

  const retry = () => {
    reset();
    void router.invalidate();
  };

  return (
    <CenteredPageState>
      <PortalError
        className={CENTERED_PAGE_STATE_CLASS}
        home={<Link to="/" />}
        onRetry={retry}
        labels={{
          title: t("status.errorTitle"),
          description: t("status.errorDescription"),
          retry: t("status.retry"),
          backHome: t("status.backHome"),
        }}
      />
    </CenteredPageState>
  );
}
