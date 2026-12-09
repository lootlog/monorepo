import { useTranslation } from "react-i18next";
import { PortalFooter } from "@lootlog/ui/components/portal-footer";
import {
  PORTAL_LEGAL_PAGES,
  type PortalSiteLabels,
} from "@lootlog/ui/lib/portal-sites";

const copyrightYear = new Date().getFullYear();

export function StatusFooter() {
  const { t } = useTranslation();

  const siteNames: PortalSiteLabels = {
    lootlog: t("status.sites.lootlog"),
    docs: t("status.sites.docs"),
    wiki: t("status.sites.wiki"),
    developer: t("status.sites.developer"),
    status: t("status.sites.status"),
    github: t("status.sites.github"),
    discord: t("status.sites.discord"),
  };

  return (
    <PortalFooter
      site="status"
      home={<a href="/" />}
      containerClassName="status-container"
      legalLinks={[
        {
          id: "privacy",
          label: t("status.footer.privacy"),
          render: <a href={PORTAL_LEGAL_PAGES.privacy} />,
        },
        {
          id: "terms",
          label: t("status.footer.terms"),
          render: <a href={PORTAL_LEGAL_PAGES.terms} />,
        },
      ]}
      labels={{
        brand: t("status.header.brand"),
        tagline: t("status.footer.tagline"),
        navigation: t("status.footer.navigation"),
        sites: t("status.footer.sites"),
        community: t("status.footer.community"),
        copyright: t("status.footer.copyright", { year: copyrightYear }),
        siteNames,
      }}
    />
  );
}
