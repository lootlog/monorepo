import { Megaphone } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Notice } from "@/components/notice";
import { useOrganizationAnnouncements } from "./use-organization-announcements";

type OrganizationAnnouncementsBannerProps = {
  selectedGuildId: string;
};

export const OrganizationAnnouncementsBanner = ({
  selectedGuildId,
}: OrganizationAnnouncementsBannerProps) => {
  const { t } = useTranslation("chat");

  const announcements = useOrganizationAnnouncements().filter(
    ({ guildId }) => selectedGuildId === "all" || guildId === selectedGuildId,
  );

  if (announcements.length === 0) return null;

  return (
    <section
      aria-label={t("organizationAnnouncements.label")}
      className="ll:flex ll:shrink-0 ll:flex-col"
    >
      {announcements.map(({ guildId, guildName, text }) => (
        <Notice
          key={guildId}
          tone="warning"
          layout="strip"
          icon=<Megaphone />
          className="ll:mt-0 ll:items-start ll:border-t-0 ll:text-xs"
        >
          <p
            tabIndex={0}
            className="ll:m-0 ll:max-h-16 ll:min-w-0 ll:flex-1 ll:overflow-y-auto ll:select-text"
            style={{ overflowWrap: "anywhere" }}
          >
            <span className="ll:font-bold">{guildName}:</span> {text}
          </p>
        </Notice>
      ))}
    </section>
  );
};
