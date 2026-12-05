import { MARGONEM_CDN_CHARACTERS_URL } from "@lootlog/domain/margonem-cdn";
import { useState } from "react";
import { cssVariables } from "./css-variables";
import { fitScale, naturalSizeOf, type SpriteSize } from "./wrapped-sprite";

const SHEET_FRAMES = 4;

const USUAL_FRAME: SpriteSize = { width: 32, height: 48 };

export const OUTFIT_FACING = { down: 0, left: 1, right: 2 } as const;

export const outfitUrl = (icon: string) =>
  `${MARGONEM_CDN_CHARACTERS_URL}${icon.startsWith("/") ? "" : "/"}${icon}`;

export const WrappedOutfit = ({
  icon,
  className,
  height,
  facing = "down",
  isWalking = false,
}: {
  icon: string;
  className: string;
  height: number;
  facing?: keyof typeof OUTFIT_FACING;
  isWalking?: boolean;
}) => {
  const [sheet, setSheet] = useState<SpriteSize | null>(null);

  const frame = sheet
    ? {
        width: sheet.width / SHEET_FRAMES,
        height: sheet.height / SHEET_FRAMES,
      }
    : USUAL_FRAME;

  const scale = fitScale(frame, { width: Infinity, height });

  return (
    <span
      className={`${className} outfit`}
      data-ready={sheet !== null}
      data-walking={isWalking}
      style={{ width: frame.width * scale, height: frame.height * scale }}
    >
      <img
        src={outfitUrl(icon)}
        alt=""
        style={{
          ...cssVariables({ "--row": OUTFIT_FACING[facing] }),
          width: frame.width * SHEET_FRAMES * scale,
          height: frame.height * SHEET_FRAMES * scale,
        }}
        onLoad={(event) => setSheet(naturalSizeOf(event.currentTarget))}
      />
    </span>
  );
};
