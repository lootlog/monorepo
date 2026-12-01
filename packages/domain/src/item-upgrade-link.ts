import { isSocketBonus } from "./item-socket.js";
import {
  isCrafted,
  type ItemUpgrade,
  isUpgradeBonusKey,
  isUpgradeLevel,
} from "./item-upgrade.js";

export const encodeItemUpgrade = (upgrade: ItemUpgrade | undefined) =>
  [
    upgrade?.reforge ? `r${upgrade.reforge}` : "",
    upgrade && upgrade.level > 0
      ? `u${upgrade.level}${upgrade.bonus ?? ""}`
      : "",
    upgrade?.symbol ? `-${upgrade.symbol}` : "",
  ].join("");

export const ITEM_UPGRADE_PATTERN =
  "(?:r(?<reforge>\\d{1,3}))?(?:u(?<level>\\d)(?<bonus>[a-z]*))?(?:-(?<symbol>[a-z]+))?";

const MAX_REFORGE = 999;

export const decodeItemUpgrade = ({
  reforge,
  level,
  bonus,
  symbol,
}: {
  reforge?: string;
  level?: string;
  bonus?: string;
  symbol?: string;
}): ItemUpgrade | undefined => {
  const value = Number(level);
  const upgradeLevel = isUpgradeLevel(value) ? value : 0;
  const reforges = Number(reforge);

  const reforged =
    Number.isSafeInteger(reforges) && reforges > 0 && reforges <= MAX_REFORGE
      ? { reforge: reforges }
      : {};

  const socket =
    symbol !== undefined && isSocketBonus(symbol) ? { symbol } : {};

  const upgrade: ItemUpgrade =
    upgradeLevel === 5 && bonus !== undefined && isUpgradeBonusKey(bonus)
      ? { ...reforged, level: upgradeLevel, bonus, ...socket }
      : { ...reforged, level: upgradeLevel, ...socket };

  return isCrafted(upgrade) ? upgrade : undefined;
};
