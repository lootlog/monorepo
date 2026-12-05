import { itemIconUrl } from "@lootlog/domain/margonem-cdn";
import { npcIconUrl } from "@lootlog/domain/npc-icon";
import { WrappedNpc } from "./wrapped-npc";
import { outfitUrl, WrappedOutfit } from "./wrapped-outfit";
import type { WrappedArt as Art } from "./wrapped-screen";

const THUMB = { width: 48, height: 48 };

export const artUrl = (art: Art) => {
  if (art.kind === "item") return itemIconUrl(art.icon);

  return art.kind === "npc" ? npcIconUrl(art.icon) : outfitUrl(art.icon);
};

export const WrappedArt = ({
  art,
  className,
}: {
  art: Art;
  className: string;
}) => {
  if (art.kind === "outfit") {
    return (
      <WrappedOutfit
        icon={art.icon}
        className={className}
        height={THUMB.height}
      />
    );
  }

  return art.kind === "npc" ? (
    <WrappedNpc icon={art.icon} className={className} box={THUMB} />
  ) : (
    <img className={`${className} item`} src={artUrl(art)} alt="" />
  );
};
