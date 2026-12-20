import { WrappedNpc } from "./wrapped-npc";
import { artUrl } from "./wrapped-art-url";
import { WrappedOutfit } from "./wrapped-outfit";
import type { WrappedArt as Art } from "./wrapped-screen";

const THUMB = { width: 48, height: 48 };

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
