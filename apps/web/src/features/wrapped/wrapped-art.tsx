import {
  itemIconUrl,
  MARGONEM_CDN_CHARACTERS_URL,
} from "@lootlog/domain/margonem-cdn";
import { npcIconUrl } from "@lootlog/domain/npc-icon";
import type { WrappedArt as Art } from "./wrapped-screen";

const outfitUrl = (icon: string) =>
  `${MARGONEM_CDN_CHARACTERS_URL}${icon.startsWith("/") ? "" : "/"}${icon}`;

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
}) =>
  art.kind === "outfit" ? (
    <span
      className={`${className} outfit`}
      style={{ backgroundImage: `url("${artUrl(art)}")` }}
    />
  ) : (
    <img className={`${className} ${art.kind}`} src={artUrl(art)} alt="" />
  );
