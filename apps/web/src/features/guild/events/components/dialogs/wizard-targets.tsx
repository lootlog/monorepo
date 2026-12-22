import { Plus } from "lucide-react";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { useSearchNpcsWithTimerData } from "@lootlog/client/main";
import { useDebounce } from "@lootlog/ui/hooks/use-debounce";
import { Button } from "@lootlog/ui/components/button";
import { Label } from "@lootlog/ui/components/label";
import { Textarea } from "@lootlog/ui/components/textarea";
import { getTargetPolicy } from "../../utils/target-policy";
import type { DraftTarget } from "./use-event-create-dialog";
import { WizardNpcResults } from "./wizard-npc-results";
import { WizardTargetMaps } from "./wizard-target-maps";

const NPC_LIMIT = 10;

export function WizardTargets({
  targets,
  onChange,
  guildId,
  world,
}: {
  targets: DraftTarget[];
  onChange: (targets: DraftTarget[]) => void;
  guildId: string;
  world: string;
}) {
  const { t } = useTranslation();
  const namesId = useId();
  const [names, setNames] = useState("");
  const [selected, setSelected] = useState("");

  const active =
    targets.find((target) => target.npcName === selected) ?? targets[0];

  const search = useDebounce(names.trim(), 300);

  const npcs = useSearchNpcsWithTimerData(
    { guildId },
    { search, world, limit: NPC_LIMIT },
    { query: { enabled: search.length > 1 && !search.includes("\n") } },
  );

  const existing = new Set(
    targets.map((target) => target.npcName.toLocaleLowerCase()),
  );

  const lines = names
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const additions = lines.filter((line) => {
    const name = line.toLocaleLowerCase();

    if (existing.has(name)) return false;
    existing.add(name);

    return true;
  });

  const append = (newTargets: DraftTarget[]) => {
    onChange([...targets, ...newTargets]);
    setNames("");
    setSelected(newTargets[0]?.npcName ?? "");
  };

  return (
    <>
      <div className="space-y-2">
        <Label htmlFor={namesId}>{t("events.wizard.names")}</Label>
        <Textarea
          id={namesId}
          aria-describedby={namesId + "-hint"}
          placeholder={t("events.wizard.namesPlaceholder")}
          value={names}
          onChange={(e) => setNames(e.target.value)}
        />
        <p id={namesId + "-hint"} className="text-xs text-muted-foreground">
          {t("events.wizard.namesHint")}
        </p>
        {lines.length > additions.length && (
          <p role="status" className="text-xs text-muted-foreground">
            {t("events.wizard.duplicates", {
              count: lines.length - additions.length,
            })}
          </p>
        )}
        {npcs.isEnabled && search === names.trim() && npcs.data && (
          <WizardNpcResults
            npcs={npcs.data}
            targets={targets}
            limit={NPC_LIMIT}
            onAdd={(npc, npcType) =>
              append([
                {
                  npcId: npc.npcId,
                  npcLvl: npc.lvl,
                  npcName: npc.name,
                  maps: [],
                  policy: {
                    ...getTargetPolicy(),
                    npcType,
                    guardMode: npcType === "TITAN" ? "AUTOMATIC" : "ASSIGNED",
                  },
                },
              ])
            }
          />
        )}
        {additions.length > 0 && (
          <Button
            type="button"
            className="max-w-full text-muted-foreground"
            variant="ghost"
            size="sm"
            onClick={() =>
              append(
                additions.map((npcName) => ({
                  npcName,
                  maps: [],
                  policy: getTargetPolicy(),
                })),
              )
            }
          >
            <Plus aria-hidden />
            {t("events.wizard.add", { count: additions.length })}
          </Button>
        )}
      </div>
      {active && (
        <>
          <div className="flex flex-wrap gap-2">
            {targets.map((target) => (
              <Button
                type="button"
                className="max-w-full"
                key={target.npcName}
                aria-pressed={target === active}
                data-active={target === active || undefined}
                variant="chip"
                size="sm"
                onClick={() => setSelected(target.npcName)}
              >
                <span className="truncate">
                  {target.npcName} ({target.maps.length})
                  {!target.npcId && t("events.wizard.unbound")}
                </span>
              </Button>
            ))}
          </div>
          <WizardTargetMaps
            key={active.npcName}
            guildId={guildId}
            target={active}
            onRemove={() =>
              onChange(targets.filter((target) => target !== active))
            }
            onChange={(maps) =>
              onChange(
                targets.map((target) =>
                  target === active ? { ...target, maps } : target,
                ),
              )
            }
          />
        </>
      )}
    </>
  );
}
