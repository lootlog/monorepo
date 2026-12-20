import { useEffect, useState } from "react";
import type { BattleTactics } from "@lootlog/domain/battle-tactics";
import type { EquipmentSet } from "@lootlog/domain/equipment-set";
import { useEquipmentSet } from "@/contexts/equipment-set-context";

const HISTORY_LIMIT = 50;

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable ||
    ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));

export function useTacticsHistory() {
  const { set, changeTactics } = useEquipmentSet();
  const tactics = set.tactics;

  const [history, setHistory] = useState<{
    readonly profession: EquipmentSet["profession"];
    readonly past: readonly BattleTactics[];
  }>({ profession: set.profession, past: [] });

  const past = history.profession === set.profession ? history.past : [];

  const apply = (edit: (current: BattleTactics) => BattleTactics) => {
    const next = edit(tactics);

    if (next === tactics) return;

    setHistory({
      profession: set.profession,
      past: [...past.slice(-HISTORY_LIMIT), tactics],
    });
    changeTactics(() => next);
  };

  const undo = () => {
    const previous = past.at(-1);

    if (!previous) return;

    setHistory({ profession: set.profession, past: past.slice(0, -1) });
    changeTactics(() => previous);
  };

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- binds Ctrl+Z to undoing the last tactics change while the editor is mounted
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (
        (event.metaKey || event.ctrlKey) &&
        !event.shiftKey &&
        event.key.toLowerCase() === "z" &&
        !isTyping(event.target)
      ) {
        event.preventDefault();
        undo();
      }
    };

    globalThis.addEventListener("keydown", onKey);

    return () => globalThis.removeEventListener("keydown", onKey);
  });

  return { tactics, apply, undo, canUndo: past.length > 0 };
}
