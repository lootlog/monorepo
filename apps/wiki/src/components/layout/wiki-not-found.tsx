import { Link } from "@tanstack/react-router";
import { PortalNotFound } from "@lootlog/ui/components/portal-not-found";
import {
  CENTERED_PAGE_STATE_CLASS,
  CenteredPageState,
} from "@/components/common/centered-page-state";
import { t } from "@/i18n/messages";

export function WikiNotFound() {
  return (
    <CenteredPageState>
      <PortalNotFound
        className={CENTERED_PAGE_STATE_CLASS}
        home={<Link to="/" />}
        labels={{
          title: t("status.notFoundTitle"),
          description: t("status.notFoundDescription"),
          backHome: t("status.backHome"),
        }}
      />
    </CenteredPageState>
  );
}
