import { npcIconUrl } from "@lootlog/domain/npc-icon";
import { cn } from "cn";
import { useTranslation } from "react-i18next";
import { IdentityCard } from "./identity-card";
import { IdentityPopover } from "./identity-popover";
import type { NpcTileNpc } from "./npc-tile-data";

type NpcTileProps = {
  className?: string;
  imageClassName?: string;
  npc: NpcTileNpc;
  passive?: boolean;
};

export function NpcTile({
  className,
  imageClassName,
  npc,
  passive,
}: NpcTileProps) {
  const { t } = useTranslation();
  const { icon, lvl, name, type } = npc;

  const detail = [
    type && t(`npcType.${type}`, { defaultValue: type }),
    lvl !== undefined &&
      lvl !== null &&
      t("common.levelShort", { level: lvl }).replace(" ", "\u00a0"),
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <IdentityPopover
      label={name}
      passive={passive}
      className={cn(
        "relative flex h-10 w-8 items-center justify-center",
        className,
      )}
      details={
        <IdentityCard kind="npc" npcType={type} name={name} detail={detail} />
      }
    >
      <img
        alt={name}
        className={cn("relative max-h-10 max-w-8 rounded-lg", imageClassName)}
        src={npcIconUrl(icon ?? "")}
      />
    </IdentityPopover>
  );
}
