import { Plus } from "lucide-react";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { uniqBy } from "es-toolkit";
import { useSearchNpcsWithTimerData } from "@lootlog/client/main";
import { useDebounce } from "@lootlog/ui/hooks/use-debounce";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@lootlog/ui/components/combobox";
import { Label } from "@lootlog/ui/components/label";
import { targetOptions } from "../../utils/target-policy";
import { createDraftTarget, type DraftTarget } from "../../utils/event-draft";
import { HeroAvatar } from "../shared/hero-avatar";

const MIN_SEARCH_LENGTH = 2;

type EventTargetSearchProps = {
  guildId: string;
  world: string;
  targets: DraftTarget[];
  onAdd: (targets: DraftTarget[]) => void;
};

export function EventTargetSearch({
  guildId,
  world,
  targets,
  onAdd,
}: EventTargetSearchProps) {
  const { t } = useTranslation();
  const id = useId();
  const [query, setQuery] = useState("");
  const name = query.trim();
  const search = useDebounce(name, 300);

  const npcs = useSearchNpcsWithTimerData(
    { guildId },
    { search, world: world || undefined, limit: 10 },
    { query: { enabled: search.length >= MIN_SEARCH_LENGTH } },
  );

  const takenIds = new Set(targets.map((target) => target.npcId));

  const takenNames = new Set(
    targets.map((target) => target.npcName.toLocaleLowerCase()),
  );

  const isFree = (npcName: string) =>
    !takenNames.has(npcName.toLocaleLowerCase());

  const settled =
    name.length >= MIN_SEARCH_LENGTH && search === name && !npcs.isFetching;

  const known = uniqBy(settled ? (npcs.data ?? []) : [], (npc) => npc.npcId)
    .filter((npc) => !takenIds.has(npc.npcId) && isFree(npc.name))
    .flatMap((npc) => {
      const npcType = targetOptions.npcType.find((type) => type === npc.type);

      return npcType
        ? [
            createDraftTarget(
              {
                npcId: npc.npcId,
                npcLvl: npc.lvl,
                npcName: npc.name,
                npcIcon: npc.icon,
              },
              npcType,
            ),
          ]
        : [];
    });

  const options =
    settled &&
    isFree(name) &&
    !known.some(
      (target) =>
        target.npcName.toLocaleLowerCase() === name.toLocaleLowerCase(),
    )
      ? [...known, createDraftTarget({ npcName: name })]
      : known;

  const add = (added: DraftTarget[]) => {
    setQuery("");

    if (added.length) onAdd(added);
  };

  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{t("events.createDialog.targets")}</Label>
      <Combobox
        items={options}
        filteredItems={options}
        value={null}
        inputValue={query}
        itemToStringLabel={(target: DraftTarget) => target.npcName}
        onInputValueChange={(next, details) => {
          if (details.reason === "input-change") setQuery(next);
        }}
        onValueChange={(target) => {
          if (target) add([target]);
        }}
      >
        <ComboboxInput
          id={id}
          showTrigger={false}
          autoComplete="off"
          className="w-full"
          aria-describedby={`${id}-hint`}
          placeholder={t("events.createDialog.targetsPlaceholder")}
          onPaste={(event) => {
            const names = event.clipboardData
              .getData("text")
              .split(/\r?\n/)
              .map((line) => line.trim())
              .filter(Boolean);

            if (names.length < 2) return;
            event.preventDefault();
            add(
              uniqBy(names.filter(isFree), (line) =>
                line.toLocaleLowerCase(),
              ).map((npcName) => createDraftTarget({ npcName })),
            );
          }}
        />
        {settled && (
          <ComboboxContent>
            <ComboboxEmpty>
              {t("events.createDialog.targetTaken")}
            </ComboboxEmpty>
            <ComboboxList aria-label={t("events.createDialog.targets")}>
              {options.map((target) => (
                <ComboboxItem
                  key={target.npcId ?? target.npcName}
                  value={target}
                  className="gap-3"
                >
                  {target.npcId ? (
                    <>
                      <HeroAvatar passive hero={target} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate">{target.npcName}</span>
                        <span className="block text-xs text-muted-foreground tabular-nums">
                          {t(`events.guard.${target.policy.npcType}`)} ·{" "}
                          {t("common.levelShort", { level: target.npcLvl })}
                        </span>
                      </span>
                    </>
                  ) : (
                    <>
                      <Plus aria-hidden />
                      <span className="min-w-0 truncate">
                        {t("events.createDialog.addByName", {
                          name: target.npcName,
                        })}
                      </span>
                    </>
                  )}
                </ComboboxItem>
              ))}
            </ComboboxList>
          </ComboboxContent>
        )}
      </Combobox>
      <p id={`${id}-hint`} className="text-xs text-muted-foreground">
        {t("events.createDialog.targetsHint")}
      </p>
    </div>
  );
}
