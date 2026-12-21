import { PageTabsLayout } from "@/components/layout/page-tabs-layout";
import { useGuildPermissions } from "@/hooks/api/use-guild-permissions";
import { canConfigureScoring, canManageEvent } from "./utils/event-access";
import { Outlet, useParams, useLocation } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";

export const EventEditPage = () => {
  const { t } = useTranslation();
  const { guildId, eventId } = useParams({ strict: false });

  const basePath = `/${guildId ?? ""}`;
  const eventIdPath = eventId ?? "";

  const { data: access } = useGuildPermissions();
  const pathname = useLocation({ select: (location) => location.pathname });
  const manage = canManageEvent(access);
  const score = canConfigureScoring(access);

  if (!access) return null;

  if (pathname.endsWith("/settings") ? !manage : !score)
    return (
      <p role="alert" className="p-5">
        {t("events.accessDenied")}
      </p>
    );

  const navItems = [
    {
      id: "settings",
      label: t("events.editSections.settings"),
      href: `/events/${eventIdPath}/edit/settings`,
    },
    {
      id: "rulebook",
      label: t("events.editSections.rulebook"),
      href: `/events/${eventIdPath}/edit/rulebook`,
    },
    {
      id: "scoring",
      label: t("events.editSections.scoring"),
      href: `/events/${eventIdPath}/edit/scoring`,
    },
  ].filter((item) => (item.id === "settings" ? manage : score));

  return (
    <div className="flex h-full min-h-0 w-full flex-col">
      <PageTabsLayout
        tabs={navItems}
        basePath={basePath}
        ariaLabel={t("events.editSections.ariaLabel")}
      >
        <Outlet />
      </PageTabsLayout>
    </div>
  );
};
