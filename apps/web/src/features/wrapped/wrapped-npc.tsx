import { npcIconUrl } from "@lootlog/domain/npc-icon";
import { useState } from "react";
import { fitScale, naturalSizeOf, type SpriteSize } from "./wrapped-sprite";

export const WrappedNpc = ({
  icon,
  className,
  box,
}: {
  icon: string;
  className: string;
  box: SpriteSize;
}) => {
  const [natural, setNatural] = useState<SpriteSize | null>(null);
  const scale = natural ? fitScale(natural, box) : 1;

  return (
    <img
      className={`${className} npc`}
      src={npcIconUrl(icon)}
      alt=""
      data-ready={natural !== null}
      data-crisp={scale >= 1}
      style={
        natural
          ? { width: natural.width * scale, height: natural.height * scale }
          : undefined
      }
      onLoad={(event) => setNatural(naturalSizeOf(event.currentTarget))}
    />
  );
};
