import { markerFor, setPvpMarker } from "@/lib/pvp-marker";
import { usePvpRecordsStore } from "@/store/pvp-records.store";
import { useBattlePanelStore } from "@/store/battle-panel.store";

import type { Other } from "@lootlog/margonem/others";
import { useEffect, useEffectEvent, useRef } from "react";
import { getLootlogOtherGlowColor } from "@/lib/margonem-runtime/adapters/glow-runtime-adapter";
import {
  getOtherCatchingGuildsTarget,
  useCharacterTooltipCatchingGuildsStore,
} from "@/store/character-tooltip-catching-guilds.store";
import { useOnlineCharacterOwnersStore } from "@/store/online-character-owners.store";
import { useOthersStore } from "@/store/others.store";
import type { RuntimeOther } from "@/lib/margonem-runtime/runtime.types";
import { runtimeOtherHandles } from "@/lib/margonem-runtime/runtime-other-handles";
import {
  isLegacyTooltipRuntimeAvailable,
  refreshWhoIsHereRuntimeTooltip,
} from "@/lib/margonem-runtime/adapters/tooltip-runtime-adapter";
import {
  EMPTY_SHIFT_VIEW_RECORD,
  useShiftCatchingGuildsGuildId,
} from "./use-shift-catching-guilds-guild-id";

const HIGHLIGHT_CLASS = "ll-who-is-here-lootlog-highlight";

const STYLE_ELEMENT_ID = "ll-who-is-here-lootlog-style";

const WHO_IS_HERE_ROOT_SELECTOR = ".whoishere-window";

const ROW_SELECTOR = ".one-other[data-id]";

const WHO_IS_HERE_ROW_SELECTOR = `${WHO_IS_HERE_ROOT_SELECTOR} ${ROW_SELECTOR}`;

const WHO_IS_HERE_COLOR_PROPERTY = "--ll-who-is-here-lootlog-color";

const WHO_IS_HERE_DISCOVERY_INTERVAL_MS = 250;

const observeWhoIsHereMutations = (
  observer: MutationObserver,
  element: Node,
) => {
  observer.observe(element, {
    childList: true,
    subtree: true,
  });
};

function getWhoIsHereRows() {
  return document.querySelectorAll<HTMLElement>(WHO_IS_HERE_ROW_SELECTOR);
}

function collectChangedRows(changes: MutationRecord[], rows: Set<HTMLElement>) {
  for (const { target, addedNodes, removedNodes } of changes) {
    const row = getContainingRow(target);

    if (row) {
      if (
        !removedNodes.length &&
        addedNodes.length === 1 &&
        addedNodes[0] instanceof HTMLElement &&
        addedNodes[0].hasAttribute("data-ll-pvp-icon")
      )
        continue;
      rows.add(row);
      continue;
    }

    for (const node of addedNodes) {
      if (!(node instanceof HTMLElement)) continue;

      if (node.matches(ROW_SELECTOR)) rows.add(node);
      else
        for (const child of node.querySelectorAll<HTMLElement>(ROW_SELECTOR))
          rows.add(child);
    }
  }
}

function clearRowHighlight(row: HTMLElement): void {
  if (row.classList.contains(HIGHLIGHT_CLASS)) {
    row.classList.remove(HIGHLIGHT_CLASS);
  }

  if (row.style.getPropertyValue(WHO_IS_HERE_COLOR_PROPERTY)) {
    row.style.removeProperty(WHO_IS_HERE_COLOR_PROPERTY);
  }
}

function setRowHighlight(row: HTMLElement, color: string): void {
  if (!row.classList.contains(HIGHLIGHT_CLASS)) {
    row.classList.add(HIGHLIGHT_CLASS);
  }

  if (row.style.getPropertyValue(WHO_IS_HERE_COLOR_PROPERTY) !== color) {
    row.style.setProperty(WHO_IS_HERE_COLOR_PROPERTY, color);
  }
}

function installStyle(): () => void {
  const existingStyle = document.getElementById(STYLE_ELEMENT_ID);

  if (existingStyle) {
    return () => undefined;
  }

  const style = document.createElement("style");
  style.id = STYLE_ELEMENT_ID;
  style.textContent = `
    .${HIGHLIGHT_CLASS} .center,
    .${HIGHLIGHT_CLASS} .name .inner,
    .${HIGHLIGHT_CLASS} .lvl {
      color: var(${WHO_IS_HERE_COLOR_PROPERTY}) !important;
    }
  `;
  document.head.append(style);

  return () => {
    style.remove();
  };
}

function getRowCharacterId(row: HTMLElement): string | null {
  const characterId = row.dataset.id;

  return characterId ? String(characterId) : null;
}

function getRowOther(
  row: HTMLElement,
  othersById: Readonly<Record<string, RuntimeOther | undefined>>,
): Other | null {
  const characterId = getRowCharacterId(row);

  if (!characterId) return null;

  if (!othersById[characterId]) return null;
  const handle = runtimeOtherHandles.get(characterId);

  return handle && "d" in handle ? handle : null;
}

function refreshWhoIsHereTooltip(row: HTMLElement, other: Other): void {
  const characterId = getRowCharacterId(row);

  if (!characterId) return;

  refreshWhoIsHereRuntimeTooltip(characterId, row, other);
}

function getContainingRow(target: EventTarget | null): HTMLElement | null {
  if (!(target instanceof Element)) return null;

  return target.closest<HTMLElement>(WHO_IS_HERE_ROW_SELECTOR);
}

function isMovingInsideRow(
  row: HTMLElement,
  relatedTarget: EventTarget | null,
): boolean {
  return relatedTarget instanceof Node && row.contains(relatedTarget);
}

export function useWhoIsHereLootlogHighlight(): void {
  const hoveredRowRef = useRef<HTMLElement | null>(null);

  const isShiftPressed = useCharacterTooltipCatchingGuildsStore(
    (state) => state.isShiftPressed,
  );

  const activeGuildId = useShiftCatchingGuildsGuildId();
  const active = activeGuildId !== null;

  const icons = useBattlePanelStore(({ isBattleCollectionEnabled, pvp }) =>
    isBattleCollectionEnabled && pvp.whoEnabled ? pvp.whoIcons : null,
  );

  const records = usePvpRecordsStore((state) => (icons ? state.records : null));

  const activeOtherId = useCharacterTooltipCatchingGuildsStore((state) =>
    Number(state.activeOther?.d.id),
  );

  const activeRecord = usePvpRecordsStore((state) =>
    activeOtherId ? state.records.get(activeOtherId) : undefined,
  );

  const observe =
    active ||
    (Boolean(icons?.length && records?.size) &&
      !isLegacyTooltipRuntimeAvailable());

  const entriesByKey = useCharacterTooltipCatchingGuildsStore((state) =>
    active ? state.entriesByKey : EMPTY_SHIFT_VIEW_RECORD,
  );

  const activeTarget = useCharacterTooltipCatchingGuildsStore((state) =>
    active ? state.activeTarget : null,
  );

  const othersById = useOthersStore((state) =>
    active ? state.othersById : EMPTY_SHIFT_VIEW_RECORD,
  );

  const ownersByCharacterKey = useOnlineCharacterOwnersStore((state) =>
    active ? state.ownersByCharacterKey : EMPTY_SHIFT_VIEW_RECORD,
  );

  const refreshRows = useEffectEvent(
    (rows: Iterable<HTMLElement> = getWhoIsHereRows()) => {
      for (const row of rows) {
        if (!row.isConnected || !row.matches(WHO_IS_HERE_ROW_SELECTOR))
          continue;
        const name = row.querySelector(".name .inner");

        if (name)
          setPvpMarker(
            name,
            icons
              ? markerFor(records?.get(Number(row.dataset.id)), icons)
              : undefined,
          );

        if (activeGuildId === null) {
          clearRowHighlight(row);
          continue;
        }

        const other = getRowOther(row, othersById);

        if (!other) {
          clearRowHighlight(row);
          continue;
        }

        const target = getOtherCatchingGuildsTarget(other);
        const entry = target ? entriesByKey[target.key] : undefined;
        setRowHighlight(row, getLootlogOtherGlowColor(entry, activeGuildId));
      }
    },
  );

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- installs the highlight stylesheet into the document
  useEffect(installStyle, []);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- observes Margonem's who-is-here rows and marks Lootlog members while active
  useEffect(() => {
    if (!observe) return;

    const pending = new Set<HTMLElement>();
    let animationFrameId: number | null = null;

    const observer = new MutationObserver((changes) => {
      collectChangedRows(changes, pending);

      if (!pending.size || animationFrameId !== null) return;

      animationFrameId = requestAnimationFrame(() => {
        animationFrameId = null;
        refreshRows(pending);
        pending.clear();
      });
    });

    let discoveryIntervalId: number | null = null;

    const observeWhoIsHereRoot = () => {
      const whoIsHereRoot = document.querySelector<HTMLElement>(
        WHO_IS_HERE_ROOT_SELECTOR,
      );

      if (!whoIsHereRoot) {
        return false;
      }

      observeWhoIsHereMutations(observer, whoIsHereRoot);

      return true;
    };

    if (!observeWhoIsHereRoot()) {
      discoveryIntervalId = window.setInterval(() => {
        if (!observeWhoIsHereRoot()) {
          return;
        }

        window.clearInterval(discoveryIntervalId ?? undefined);
        discoveryIntervalId = null;
        refreshRows();
      }, WHO_IS_HERE_DISCOVERY_INTERVAL_MS);
    }

    return () => {
      if (animationFrameId !== null) {
        cancelAnimationFrame(animationFrameId);
      }

      if (discoveryIntervalId !== null) {
        window.clearInterval(discoveryIntervalId);
      }

      observer.disconnect();

      for (const row of getWhoIsHereRows()) {
        clearRowHighlight(row);
        setPvpMarker(row, undefined);
      }
    };
  }, [observe]);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- re-marks the who-is-here rows when the owners change
  useEffect(() => {
    if (!observe) return;
    refreshRows();
  }, [
    active,
    observe,
    icons,
    records,
    entriesByKey,
    othersById,
    ownersByCharacterKey,
  ]);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- mouse listeners on Margonem's who-is-here list that track the hovered row
  useEffect(() => {
    const handleMouseOver = (event: MouseEvent) => {
      const row = getContainingRow(event.target);

      if (!row || isMovingInsideRow(row, event.relatedTarget)) return;

      hoveredRowRef.current = row;
      const other = getRowOther(row, useOthersStore.getState().othersById);

      if (!other) return;
      const store = useCharacterTooltipCatchingGuildsStore.getState();

      if (store.isShiftPressed) store.setActiveOther(other);
      refreshWhoIsHereTooltip(row, other);
    };

    const handleMouseOut = (event: MouseEvent) => {
      const row = getContainingRow(event.target);

      if (!row || isMovingInsideRow(row, event.relatedTarget)) return;

      const other = getRowOther(row, useOthersStore.getState().othersById);

      const activeOther =
        useCharacterTooltipCatchingGuildsStore.getState().activeOther;

      if (hoveredRowRef.current === row) {
        hoveredRowRef.current = null;
      }

      if (other && activeOther?.d.id === other.d.id) {
        useCharacterTooltipCatchingGuildsStore.getState().clearActiveOther();
      }
    };

    document.addEventListener("mouseover", handleMouseOver);
    document.addEventListener("mouseout", handleMouseOut);

    return () => {
      document.removeEventListener("mouseover", handleMouseOver);
      document.removeEventListener("mouseout", handleMouseOut);
    };
  }, []);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- refreshes the hovered row's highlight when the owners change
  useEffect(() => {
    const hoveredRow = hoveredRowRef.current;

    if (!hoveredRow) return;

    const currentOthersById = active
      ? othersById
      : useOthersStore.getState().othersById;

    const other = getRowOther(hoveredRow, currentOthersById);

    if (!other) return;

    const store = useCharacterTooltipCatchingGuildsStore.getState();

    if (isShiftPressed) store.setActiveOther(other);
    refreshWhoIsHereTooltip(hoveredRow, other);

    if (
      !isShiftPressed &&
      useCharacterTooltipCatchingGuildsStore.getState().activeOther?.d.id ===
        other.d.id
    ) {
      store.clearActiveOther();
    }
  }, [active, isShiftPressed, othersById, activeRecord]);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- highlights the active target's who-is-here row
  useEffect(() => {
    if (!active || !activeTarget) return;

    const row = document.querySelector<HTMLElement>(
      `${WHO_IS_HERE_ROW_SELECTOR}[data-id="${CSS.escape(activeTarget.characterId)}"]`,
    );

    if (!row) return;

    const other = getRowOther(row, othersById);

    if (!other) return;

    if (
      hoveredRowRef.current &&
      hoveredRowRef.current !== row &&
      activeTarget.characterId === String(other.d.id)
    ) {
      return;
    }

    refreshWhoIsHereTooltip(row, other);
  }, [active, activeTarget, entriesByKey, othersById]);
}
