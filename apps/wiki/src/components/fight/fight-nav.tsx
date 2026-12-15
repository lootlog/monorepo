import { PageTabs } from "@/components/common/page-tabs";
import { RouteTabLink } from "@/components/common/route-tab-link";
import { t } from "@/i18n/messages";

export function FightNav() {
  return (
    <PageTabs label={t("fightPage.sections")}>
      <li>
        <RouteTabLink to="/simulator" activeOptions={{ exact: true }}>
          {t("fightPage.analysisTab")}
        </RouteTabLink>
      </li>
      <li>
        <RouteTabLink to="/simulator/$side" params={{ side: "mine" }}>
          {t("fightPage.myTab")}
        </RouteTabLink>
      </li>
      <li>
        <RouteTabLink to="/simulator/$side" params={{ side: "opponent" }}>
          {t("fightPage.opponentTab")}
        </RouteTabLink>
      </li>
    </PageTabs>
  );
}
