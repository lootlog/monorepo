import { Outlet } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { GuildWorldHeaderSwitcher } from "@/components/layout/guild-world-header-switcher";
import { PageTabsLayout } from "@/components/layout/page-tabs-layout";
import { ROUTES } from "@/config/routes";
import { useGuildId } from "@/hooks/context/use-guild-id";

export const HeroesLayout = () => {
  const { t } = useTranslation();
  const guildId = useGuildId() ?? "";

  return (
    <div className="flex min-h-0 w-full min-w-0 flex-1 flex-col">
      <GuildWorldHeaderSwitcher />
      <PageTabsLayout
        basePath={ROUTES.guild.heroSightings(guildId)}
        tabs={[
          { id: "detected", label: t("heroSightings.tabs.detected"), href: "" },
          { id: "runs", label: t("heroSightings.tabs.runs"), href: "/runs" },
        ]}
        ariaLabel={t("heroSightings.tabs.label")}
      >
        <Outlet />
      </PageTabsLayout>
    </div>
  );
};
