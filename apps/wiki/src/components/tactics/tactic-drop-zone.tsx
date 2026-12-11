import type { ReactNode } from "react";
import { cn } from "cn";
import {
  DROP_ATTRIBUTE,
  sameDropTarget,
  useTacticDnd,
  type TacticDragItem,
  type TacticDropTarget,
} from "./tactic-dnd";

export function TacticDropZone({
  target,
  accepts,
  className,
  readyClassName,
  hoverClassName,
  children,
}: {
  target: TacticDropTarget;
  accepts: (item: TacticDragItem) => boolean;
  className?: string;
  readyClassName?: string;
  hoverClassName?: string;
  children?: ReactNode;
}) {
  const { drag } = useTacticDnd();
  const isReady = drag !== null && accepts(drag.item);
  const isHovered = isReady && sameDropTarget(drag.target, target);

  return (
    <div
      {...{ [DROP_ATTRIBUTE]: JSON.stringify(target) }}
      className={cn(
        className,
        isReady && readyClassName,
        isHovered && hoverClassName,
      )}
    >
      {children}
    </div>
  );
}
