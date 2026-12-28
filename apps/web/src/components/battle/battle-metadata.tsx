import { MetaItem } from "@/components/common/meta-item";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@lootlog/ui/components/tooltip";
import {
  Award,
  Calendar,
  Clock,
  Earth,
  Lock,
  Swords,
  Unlock,
} from "lucide-react";
import type { FC, ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { Battle } from "@/lib/api/battlelog-types";
import { upperFirst } from "es-toolkit";
import { BATTLE_TEXT_COLORS } from "@lootlog/battle-ui/lib/battle-color-palette";
import { timestampToDate } from "@/utils/date/parse-timestamp-to-date";
import { formatDuration } from "@/utils/date/format-duration";

export type BattleMetadataProps = {
  battle: Battle;
  showVisibility: boolean;
};

type BattleMetadataItem = {
  key: string;
  icon: FC<{ className?: string }>;
  label: ReactNode;
  tooltip: string;
  className?: string;
};

export const BattleMetadata: FC<BattleMetadataProps> = ({
  battle,
  showVisibility,
}) => {
  const { t } = useTranslation();

  const warrior = battle.warriors.find(
    (w) => w.originalId === battle.characterId,
  );

  const items: BattleMetadataItem[] = [
    {
      key: "startTime",
      icon: Calendar,
      label: timestampToDate(battle.createdAt),
      tooltip: t("battleUi.metadata.startTime"),
    },
    {
      key: "duration",
      icon: Clock,
      label: formatDuration(Math.floor(battle.duration), "compact"),
      tooltip: t("battleUi.metadata.duration"),
    },
    {
      key: "world",
      icon: Earth,
      label: upperFirst(battle.world),
      tooltip: t("battleUi.metadata.world"),
    },
  ];

  if (showVisibility) {
    items.push({
      key: "visibility",
      icon: battle.public ? Unlock : Lock,
      label: battle.public
        ? t("battleUi.metadata.public")
        : t("battleUi.metadata.private"),
      tooltip: battle.public
        ? t("battleUi.metadata.publicTooltip")
        : t("battleUi.metadata.privateTooltip"),
    });
  }

  if (warrior?.ph !== 0 && warrior?.ph !== undefined) {
    items.push({
      key: "honorPoints",
      icon: Award,
      label: t("battleUi.metadata.honorPointsLabel", { value: warrior.ph }),
      tooltip: t("battleUi.metadata.honorPointsTooltip"),
    });
  }

  if (battle.matchmaking) {
    items.push({
      key: "matchmaking",
      icon: Swords,
      label: t("battleUi.metadata.matchmaking"),
      tooltip: t("battleUi.metadata.matchmakingTooltip"),
      className: BATTLE_TEXT_COLORS.metric.secondary,
    });
  }

  return items.map((item) => (
    <Tooltip key={item.key}>
      <TooltipTrigger
        render={
          <button
            type="button"
            className="focus-ring flex min-h-6 items-center rounded-sm cursor-help"
          />
        }
      >
        <MetaItem
          icon={item.icon}
          label={item.tooltip}
          className={item.className}
        >
          {item.label}
        </MetaItem>
      </TooltipTrigger>
      <TooltipContent side="top" sideOffset={8}>
        <p>{item.tooltip}</p>
      </TooltipContent>
    </Tooltip>
  ));
};
