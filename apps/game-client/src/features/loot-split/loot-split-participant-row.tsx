import { cn } from "cn";
import type { FC } from "react";
import { useTranslation } from "@/i18n/translation";
import { LootSplitChoiceChip } from "./loot-split-choice-chip";
import type {
  LootSplit,
  LootSplitItem,
  LootSplitStatus,
} from "./loot-split-model";
import { LootSplitStatusIcon } from "./loot-split-status-icon";

type LootSplitParticipantRowProps = {
  participant: LootSplit["participants"][number];
  status: LootSplitStatus;
  view: LootSplit["views"][string] | undefined;
  items: readonly LootSplitItem[];
  isHero: boolean;
};

export const LootSplitParticipantRow: FC<LootSplitParticipantRowProps> = ({
  participant,
  status,
  view,
  items,
  isHero,
}) => {
  const { t } = useTranslation("lootSplit");
  const byLootFilter = view?.autoAccept === "lootFilter";

  const statusTitle =
    view?.autoAccept === "newFight"
      ? t("status.acceptedByNewFight")
      : byLootFilter
        ? t("status.acceptedByLootFilter")
        : t(`status.${status}`);

  return (
    <tr className="ll:h-6">
      <th
        scope="row"
        title={statusTitle}
        className="ll:p-0 ll:pr-1.5 ll:text-left ll:font-normal"
      >
        <span className="ll:flex ll:items-center ll:gap-1.5 ll:whitespace-nowrap">
          <LootSplitStatusIcon status={status} byLootFilter={byLootFilter} />
          <span
            className={cn(
              "ll:max-w-26 ll:truncate",
              isHero && "ll:text-sky-300",
              status === "unknown" && "ll:text-foreground/50",
            )}
          >
            {participant.name}
          </span>
        </span>
      </th>
      {items.map((item) => {
        const choice = view?.choices[item.id];

        const label = t("cellLabel", {
          player: participant.name,
          item: item.name,
          choice: t(
            byLootFilter
              ? "choices.lootFilter"
              : `choices.${choice ?? "unknown"}`,
          ),
        });

        return (
          <td key={item.id} className="ll:p-0 ll:text-center">
            <LootSplitChoiceChip choice={choice} label={label} />
          </td>
        );
      })}
    </tr>
  );
};
