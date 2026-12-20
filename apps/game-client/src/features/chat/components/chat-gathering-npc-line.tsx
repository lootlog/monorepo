import type { ReactNode } from "react";
import { getChatNpcCoordinatesLabel } from "./chat-message.helpers";

export type ChatGatheringNpc = {
  name: string;
  lvl?: number;
  prof?: string;
  location?: string;
  x?: number;
  y?: number;
};

type ChatGatheringNpcLineProps = {
  npc: ChatGatheringNpc;
  action?: ReactNode;
};

export function ChatGatheringNpcLine({
  npc,
  action,
}: ChatGatheringNpcLineProps) {
  const location = [npc.location, getChatNpcCoordinatesLabel(npc)]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="ll:flex ll:min-h-[32px] ll:min-w-0 ll:items-center ll:gap-[6px]">
      <div className="ll:flex ll:min-h-[32px] ll:min-w-0 ll:flex-1 ll:flex-col ll:justify-center ll:gap-0">
        <div
          className="ll:truncate ll:text-[10px] ll:leading-[14px] ll:font-semibold"
          title={npc.name}
        >
          {npc.name}
          {npc.lvl !== undefined && (
            <span className="ll:font-normal">{` (${npc.lvl}${npc.prof ?? ""})`}</span>
          )}
        </div>
        {location && (
          <div className="ll:text-[10px] ll:leading-[15px] ll:text-muted-foreground">
            {location}
          </div>
        )}
      </div>
      {action}
    </div>
  );
}
