import {
  type ChatGatheringNpc,
  ChatGatheringNpcLine,
} from "./chat-gathering-npc-line";
import type { ReactNode } from "react";
import { useTranslation } from "@/i18n/translation";

type Props = {
  npc?: ChatGatheringNpc;
  action?: ReactNode;
  description?: string;
  minLvl?: number;
  maxLvl?: number;
};

export function ChatGatheringDetails({
  npc,
  action,
  description,
  minLvl,
  maxLvl,
}: Props) {
  const { t } = useTranslation("chat");

  const level =
    minLvl !== undefined || maxLvl !== undefined
      ? t("gatherings.level", { min: minLvl ?? 0, max: maxLvl ?? "∞" })
      : null;

  return (
    <div className="ll:flex ll:min-w-0 ll:flex-col ll:gap-[2px] ll:[overflow-wrap:anywhere]">
      {npc && <ChatGatheringNpcLine npc={npc} action={action} />}
      {(!npc || description || level) && (
        <div className="ll:flex ll:min-h-[32px] ll:min-w-0 ll:items-center ll:gap-[6px]">
          <div className="ll:flex ll:min-w-0 ll:flex-1 ll:flex-col ll:gap-[2px]">
            <div className="ll:whitespace-pre-wrap ll:text-[11px]">
              {description || (!npc && t("gatherings.noDescription"))}
            </div>
            {level && <div className="ll:text-[10px]">{level}</div>}
          </div>
          {!npc && action}
        </div>
      )}
    </div>
  );
}
