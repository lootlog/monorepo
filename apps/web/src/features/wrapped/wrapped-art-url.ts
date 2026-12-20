import {
  MARGONEM_CDN_CHARACTERS_URL,
  itemIconUrl,
} from "@lootlog/domain/margonem-cdn";
import { npcIconUrl } from "@lootlog/domain/npc-icon";
import type { WrappedArt as Art } from "./wrapped-screen";

export const outfitUrl = (icon: string) =>
  `${MARGONEM_CDN_CHARACTERS_URL}${icon.startsWith("/") ? "" : "/"}${icon}`;

export const artUrl = (art: Art) => {
  if (art.kind === "item") return itemIconUrl(art.icon);

  return art.kind === "npc" ? npcIconUrl(art.icon) : outfitUrl(art.icon);
};
