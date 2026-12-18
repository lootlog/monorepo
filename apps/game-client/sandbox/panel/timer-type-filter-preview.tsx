import { QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import { createPortal } from "react-dom";
import { NpcType } from "@/api/npcs.api";
import { getLootlogPortalContainer } from "@/components/ui/theme-boundary";
import {
  toolbarStripLightClassName,
  toolbarStripRowClassName,
} from "@/components/ui/toolbar-strip";
import { TIMER_NPC_TYPES } from "@/features/timers/constants/timer-npc-types";
import { TimersNpcTypeFilter } from "@/features/timers/components/timers-npc-type-filter";
import { queryClient } from "@/lib/query-client";

const PRESETS: readonly { title: string; types: readonly NpcType[] }[] = [
  { title: "All types", types: TIMER_NPC_TYPES },
  { title: "One type", types: [NpcType.HERO] },
  {
    title: "Three types",
    types: [NpcType.ELITE2, NpcType.HERO, NpcType.TITAN],
  },
  {
    title: "Five types",
    types: TIMER_NPC_TYPES.filter((type) => type !== NpcType.EVENT_HERO),
  },
  { title: "No types", types: [] },
];

const LAYOUTS = [
  { title: "Desktop · 240px", width: 240, mobile: false },
  { title: "Mobile · 263px", width: 263, mobile: true },
];

function PreviewRow({ types }: { types: readonly NpcType[] }) {
  const [selected, setSelected] = useState<NpcType[]>([...types]);

  return (
    <div
      className={`${toolbarStripLightClassName} ${toolbarStripRowClassName}`}
    >
      <span className="ll:flex ll:min-w-0 ll:flex-1 ll:items-center ll:px-2 ll:text-[11px] ll:text-muted-foreground ll:mobile:text-[13px]">
        Szukaj…
      </span>
      <TimersNpcTypeFilter selectedNpcTypes={selected} onChange={setSelected} />
    </div>
  );
}

export function TimerTypeFilterPreview({ onClose }: { onClose: () => void }) {
  const container = getLootlogPortalContainer();

  if (!container) return null;

  return createPortal(
    <QueryClientProvider client={queryClient}>
      <div className="sbx-preview" role="dialog" aria-label="Timer type filter">
        <header className="sbx-preview-header">
          <strong>Timer type filter (click a trigger to change types)</strong>
          <button type="button" onClick={onClose}>
            Close
          </button>
        </header>
        <div className="sbx-preview-columns">
          {LAYOUTS.map(({ title, width, mobile }) => (
            <section key={title}>
              <h3>{title}</h3>
              <div
                className={mobile ? "ll-mobile" : undefined}
                style={{ width }}
              >
                {PRESETS.map((preset) => (
                  <div key={preset.title} className="sbx-preview-filter">
                    <h3>{preset.title}</h3>
                    <PreviewRow types={preset.types} />
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </QueryClientProvider>,
    container,
  );
}
