import { t } from "@/i18n/messages";
import { useTacticDnd, type TacticDragItem } from "./tactic-dnd";
import { TacticDropZone } from "./tactic-drop-zone";

const placesRule = (item: TacticDragItem) =>
  item.kind === "rule" ||
  item.kind === "paletteAction" ||
  item.kind === "paletteTemplate";

export function TacticGap({ index }: { index: number }) {
  const { drag } = useTacticDnd();

  return (
    <TacticDropZone
      target={{ kind: "gap", index }}
      accepts={placesRule}
      className="flex h-2 items-center justify-center rounded-xl text-xs text-muted-foreground motion-safe:transition-[height,border-color,background-color,color]"
      readyClassName="h-10 border border-dashed border-border/70"
      hoverClassName="h-14 border-primary bg-primary/10 text-primary"
    >
      {drag !== null && placesRule(drag.item)
        ? t("skills.tactics.dropHere")
        : null}
    </TacticDropZone>
  );
}
