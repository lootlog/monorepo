import { PageTabs } from "@/components/layout/page-tabs";
import { useTranslation } from "react-i18next";

export type EventTab =
  | "overview"
  | "ranking"
  | "kills"
  | "guard"
  | "statistics"
  | "rules";

type EventPageTabsProps = {
  guildId: string;
  eventId: string;
  activeId: EventTab;
};

export const EventPageTabs = ({
  guildId,
  eventId,
  activeId,
}: EventPageTabsProps) => {
  const { t } = useTranslation();

  return (
    <PageTabs
      ariaLabel={t("events.tabs.label")}
      basePath={`/${guildId}/events/${eventId}`}
      activeId={activeId}
      tabs={[
        { id: "overview", label: t("events.tabs.overview"), href: "" },
        { id: "guard", label: t("events.tabs.guard"), href: "/guard" },
        { id: "ranking", label: t("events.tabs.ranking"), href: "/ranking" },
        { id: "kills", label: t("events.tabs.kills"), href: "/kills" },
        {
          id: "statistics",
          label: t("events.tabs.statistics"),
          href: "/statistics",
        },
        { id: "rules", label: t("events.tabs.rules"), href: "/rules" },
      ]}
    />
  );
};
