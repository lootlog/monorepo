import { WrappedNpc } from "../wrapped-npc";
import { WrappedOutfit } from "../wrapped-outfit";
import { artUrl } from "../wrapped-art-url";
import type { WrappedArt } from "../wrapped-screen";

const HERO_NPC = { width: 250, height: 220 };

const SOURCE_NPC = { width: 230, height: 132 };

const HERO_OUTFIT_HEIGHT = 192;

export const RevealScene = ({
  art,
  companion,
}: {
  art: WrappedArt;
  companion: WrappedArt | null;
}) => {
  if (art.kind === "item") {
    return (
      <div className="scene" data-scene="drop">
        <span className="slot">
          <img className="item" src={artUrl(art)} alt="" />
        </span>
        {companion?.kind === "npc" && (
          <span className="lair">
            <WrappedNpc
              icon={companion.icon}
              className="source"
              box={SOURCE_NPC}
            />
          </span>
        )}
      </div>
    );
  }

  if (art.kind === "npc") {
    return (
      <div className="scene" data-scene="lair">
        <span className="lair">
          <WrappedNpc icon={art.icon} className="hero" box={HERO_NPC} />
        </span>
      </div>
    );
  }

  return (
    <div className="scene" data-scene="party">
      {companion?.kind === "outfit" && (
        <span className="hearts" aria-hidden="true">
          <b />
          <i />
          <i />
          <i />
          <i />
          <i />
          <i />
          <i />
        </span>
      )}
      <span className="lair">
        {companion?.kind === "outfit" && (
          <WrappedOutfit
            icon={companion.icon}
            className="hero"
            height={HERO_OUTFIT_HEIGHT}
            facing="right"
            isWalking
          />
        )}
        <WrappedOutfit
          icon={art.icon}
          className="hero"
          height={HERO_OUTFIT_HEIGHT}
          facing={companion?.kind === "outfit" ? "left" : "down"}
          isWalking
        />
      </span>
    </div>
  );
};
