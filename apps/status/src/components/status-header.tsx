import { ArrowUpRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@lootlog/ui/components/button";
import { PortalHeader } from "@lootlog/ui/components/portal-header";
import { PUBLIC_SITE_ORIGINS } from "@lootlog/domain/public-sites";

export function StatusHeader() {
  const { t } = useTranslation();

  return (
    <PortalHeader
      title={`${t("status.header.brand")} ${t("status.header.badge")}`}
      section={t("status.header.badge")}
      home={<a href="/" />}
      links={[
        {
          id: "services",
          label: t("status.header.services"),
          render: <a href="#services" />,
        },
        {
          id: "uptime",
          label: t("status.header.uptime"),
          render: <a href="#uptime" />,
        },
        {
          id: "incidents",
          label: t("status.header.incidents"),
          render: <a href="#incidents" />,
        },
      ]}
      actions={
        <Button
          variant="outline"
          size="sm"
          nativeButton={false}
          render={
            <a href={PUBLIC_SITE_ORIGINS.web}>
              <span className="sm:hidden">{t("status.header.brand")}</span>
              <span className="hidden sm:inline">
                {t("status.header.openLootlog")}
              </span>
              <ArrowUpRight aria-hidden="true" className="size-3.5" />
            </a>
          }
        />
      }
      labels={{
        skipToContent: t("status.skipToContent"),
        navigation: t("status.header.navigation"),
        menu: t("status.header.menu"),
        closeNavigation: t("status.header.closeNavigation"),
      }}
    />
  );
}
