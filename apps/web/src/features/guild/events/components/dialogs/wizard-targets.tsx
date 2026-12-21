import { Plus, X } from "lucide-react";
import { CatalogMaps } from "./catalog-maps";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  useGetMaps,
  useGetMapTemplates,
  useSearchNpcsWithTimerData,
} from "@lootlog/client/main";
import { useDebounce } from "@lootlog/ui/hooks/use-debounce";
import { Button } from "@lootlog/ui/components/button";
import { Textarea } from "@lootlog/ui/components/textarea";
import { Input } from "@lootlog/ui/components/input";
import { getTargetPolicy, targetOptions } from "../../utils/target-policy";
import type { DraftTarget } from "./use-event-create-dialog";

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
  const [names, setNames] = useState("");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState("");

  const active =
    targets.find((target) => target.npcName === selected) ?? targets[0];

  const search = useDebounce(names.trim(), 300);

  const npcs = useSearchNpcsWithTimerData(
    { guildId },
    { search, world, limit: 10 },
    { query: { enabled: search.length > 1 && !search.includes("\n") } },
  );

  const maps = useGetMaps();
  const templates = useGetMapTemplates({ guildId });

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

  const updateMaps = (
    added: { id: number; name: string }[],
    remove?: number,
  ) => {
    if (!active) return;
    const all = new Map(active.maps.map((map) => [map.mapId, map]));

    if (remove !== undefined) all.delete(remove);

    for (const map of added) {
      if (!all.has(map.id))
        all.set(map.id, { mapId: map.id, mapName: map.name });
    }

    onChange(
      targets.map((target) =>
        target === active
          ? { ...target, maps: Array.from(all.values()) }
          : target,
      ),
    );
    setQuery("");
  };

  return (
    <>
      <Textarea
        aria-label={t("events.wizard.names")}
        placeholder={t("events.wizard.names")}
        value={names}
        onChange={(e) => setNames(e.target.value)}
      />
      {lines.length > additions.length && (
        <p role="status">
          {t("events.wizard.duplicates", {
            count: lines.length - additions.length,
          })}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          className="max-w-full"
          variant="outline"
          disabled={!additions.length}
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
          {t("events.wizard.add", { count: additions.length })}
        </Button>
        {npcs.isEnabled &&
          search === names.trim() &&
          npcs.data?.map((npc) => {
            const npcType = targetOptions.npcType.find(
              (type) => type === npc.type,
            );

            if (
              !npcType ||
              targets.some(
                (target) =>
                  target.npcName.toLowerCase() === npc.name.toLowerCase() ||
                  target.npcId === npc.npcId,
              )
            )
              return null;

            return (
              <Button
                type="button"
                className="max-w-full"
                key={npc.timerKey}
                variant="chip"
                onClick={() =>
                  append([
                    {
                      npcId: npc.npcId,
                      npcLvl: npc.lvl,
                      npcName: npc.name,
                      maps: [],
                      policy: {
                        ...getTargetPolicy(),
                        npcType,
                        guardMode:
                          npcType === "TITAN" ? "AUTOMATIC" : "ASSIGNED",
                      },
                    },
                  ])
                }
              >
                <span className="truncate">
                  {npc.name} · {npc.lvl} · {t(`events.guard.${npcType}`)}
                </span>
              </Button>
            );
          })}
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
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              className="max-w-full"
              variant="ghost-destructive"
              size="sm"
              onClick={() =>
                onChange(targets.filter((target) => target !== active))
              }
            >
              <span className="truncate">
                {t("events.wizard.remove", { name: active.npcName })}
              </span>
            </Button>
            {templates.data?.map((template) => (
              <Button
                type="button"
                className="max-w-full"
                variant="outline"
                size="sm"
                key={template.id}
                onClick={() => updateMaps(template.maps)}
              >
                <span className="truncate">{template.name}</span>
              </Button>
            ))}
          </div>
          <CatalogMaps
            key={active.npcName}
            target={active}
            onAdd={updateMaps}
          />
          <Input
            type="search"
            aria-label={t("events.wizard.maps")}
            placeholder={t("events.wizard.maps")}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {query.trim() && (
            <div className="flex flex-wrap gap-2">
              {maps.data
                ?.filter((map) =>
                  map.name
                    .toLocaleLowerCase()
                    .includes(query.trim().toLocaleLowerCase()),
                )
                .slice(0, 10)
                .map((map) => (
                  <Button
                    type="button"
                    className="max-w-full"
                    variant="chip"
                    key={map.id}
                    onClick={() => updateMaps([map])}
                  >
                    <Plus aria-hidden />
                    <span className="truncate">{map.name}</span>
                  </Button>
                ))}
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            {active.maps.map((map) => (
              <Button
                type="button"
                className="max-w-full"
                variant="outline"
                size="sm"
                aria-label={t("events.maps.remove", { name: map.mapName })}
                key={map.mapId}
                onClick={() => updateMaps([], map.mapId)}
              >
                <span className="truncate">{map.mapName}</span>
                <X aria-hidden />
              </Button>
            ))}
          </div>
        </>
      )}
    </>
  );
}
