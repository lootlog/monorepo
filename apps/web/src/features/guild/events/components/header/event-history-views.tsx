import { useNavigate } from "@tanstack/react-router";
import { cn } from "cn";
import { useTranslation } from "react-i18next";
import { LIST_TILE_INSET_CLASS } from "@lootlog/ui/lib/list-tile";
import { PillToggleGroup } from "@/components/common/pill-toggle-group";

const VIEW_PATHS = {
  kills: "/$guildId/events/$eventId/kills",
  statistics: "/$guildId/events/$eventId/statistics",
} as const;

type EventHistoryViewsProps = {
  guildId: string;
  eventId: string;
  value: keyof typeof VIEW_PATHS;
};

export function EventHistoryViews({
  guildId,
  eventId,
  value,
}: EventHistoryViewsProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();

  return (
    <div className={cn("border-b border-border py-2", LIST_TILE_INSET_CLASS)}>
      <PillToggleGroup
        label={t("events.historyViews.label")}
        value={value}
        options={[
          { value: "kills", label: t("events.historyViews.kills") },
          { value: "statistics", label: t("events.historyViews.statistics") },
        ]}
        onValueChange={(view) =>
          void navigate({
            to: VIEW_PATHS[view],
            params: { guildId, eventId },
          })
        }
      />
    </div>
  );
}
