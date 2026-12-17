import { npcIconUrl } from "@lootlog/domain/npc-icon";
import { isAppearanceNpcType } from "@lootlog/schema/npc-appearance";
import {
  NPC_TYPE_TEXT_CLASS,
  npcTypeColorStyle,
} from "@lootlog/ui/lib/npc-type-colors";
import { cn } from "cn";
import { useTranslation } from "react-i18next";
import type { NotificationNpcOption } from "../hooks/use-notification-rule-form";

type NotificationNpcOptionContentProps = {
  npc: NonNullable<NotificationNpcOption["npc"]>;
};

export const NotificationNpcOptionContent = ({
  npc,
}: NotificationNpcOptionContentProps) => {
  const { t } = useTranslation();

  const typeColorStyle = isAppearanceNpcType(npc.type)
    ? npcTypeColorStyle(npc.type)
    : undefined;

  const details = `${t("common.levelShort", { level: npc.lvl })} · #${npc.npcId}`;

  return (
    <>
      <span className="flex h-9 w-8 shrink-0 items-center justify-center">
        {npc.icon ? (
          <img
            alt=""
            className="max-h-9 max-w-8 object-contain"
            loading="lazy"
            src={npcIconUrl(npc.icon)}
          />
        ) : null}
      </span>
      <span
        className="flex min-w-0 flex-1 flex-col leading-tight"
        style={typeColorStyle}
      >
        <span
          className={cn(
            "truncate text-sm font-medium",
            typeColorStyle && NPC_TYPE_TEXT_CLASS,
          )}
        >
          {npc.name}
        </span>
        <span className="truncate text-xs tabular-nums opacity-70">
          {details}
        </span>
      </span>
    </>
  );
};
