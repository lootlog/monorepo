import { Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { SearchNpcsWithTimerDataQueryResult } from "@lootlog/client/main";
import { HeroAvatar } from "../shared/hero-avatar";
import { targetOptions, type TargetPolicy } from "../../utils/target-policy";
import type { DraftTarget } from "./use-event-create-dialog";

type SearchedNpc = SearchNpcsWithTimerDataQueryResult[number];

type WizardNpcResultsProps = {
  npcs: SearchedNpc[];
  targets: DraftTarget[];
  limit: number;
  onAdd: (npc: SearchedNpc, npcType: TargetPolicy["npcType"]) => void;
};

export function WizardNpcResults({
  npcs,
  targets,
  limit,
  onAdd,
}: WizardNpcResultsProps) {
  const { t } = useTranslation();
  const takenIds = new Set(targets.map((target) => target.npcId));

  const takenNames = new Set(
    targets.map((target) => target.npcName.toLocaleLowerCase()),
  );

  const available = npcs.flatMap((npc) => {
    const npcType = targetOptions.npcType.find((type) => type === npc.type);

    return !npcType ||
      takenIds.has(npc.npcId) ||
      takenNames.has(npc.name.toLocaleLowerCase())
      ? []
      : [{ npc, npcType }];
  });

  if (!available.length)
    return (
      <p role="status" className="text-xs text-muted-foreground">
        {t("events.wizard.noNpcs")}
      </p>
    );

  return (
    <div className="space-y-1.5">
      <ul className="max-h-64 divide-y overflow-y-auto overscroll-contain rounded-lg border">
        {available.map(({ npc, npcType }) => (
          <li key={npc.timerKey}>
            <button
              type="button"
              className="flex w-full cursor-pointer items-center gap-3 px-3 py-1.5 text-start focus-ring-inset transition-colors hover:bg-muted/40 motion-reduce:transition-none"
              onClick={() => onAdd(npc, npcType)}
            >
              <HeroAvatar
                hero={{
                  npcId: npc.npcId,
                  npcName: npc.name,
                  npcIcon: npc.icon,
                }}
              />
              <span className="min-w-0 flex-1">
                <span className="block font-medium wrap-anywhere">
                  {npc.name}
                </span>
                <span className="block text-xs text-muted-foreground tabular-nums">
                  {t(`events.guard.${npcType}`)} ·{" "}
                  {t("common.levelShort", { level: npc.lvl })}
                </span>
              </span>
              <Plus
                aria-hidden
                className="size-4 shrink-0 text-muted-foreground"
              />
            </button>
          </li>
        ))}
      </ul>
      {npcs.length >= limit && (
        <p className="text-xs text-muted-foreground">
          {t("events.wizard.npcLimit", { count: limit })}
        </p>
      )}
    </div>
  );
}
