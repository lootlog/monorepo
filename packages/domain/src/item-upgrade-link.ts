import { isSocketBonus } from "./item-socket.js";
import {
  isCrafted,
  type ItemUpgrade,
  isUpgradeBonusKey,
  isUpgradeLevel,
  type UpgradeBonusKey,
} from "./item-upgrade.js";

const LEGACY_UPGRADE_BONUSES = new Map<string, UpgradeBonusKey>([
  ["endest", "enfatig"],
  ["manadest", "manafatig"],
]);

const decodeUpgradeBonus = (bonus: string | undefined) => {
  if (bonus === undefined) return undefined;

  return isUpgradeBonusKey(bonus) ? bonus : LEGACY_UPGRADE_BONUSES.get(bonus);
};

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

  const upgradeBonus = decodeUpgradeBonus(bonus);

  const upgrade: ItemUpgrade =
    upgradeLevel === 5 && upgradeBonus !== undefined
      ? { ...reforged, level: upgradeLevel, bonus: upgradeBonus, ...socket }
      : { ...reforged, level: upgradeLevel, ...socket };

  return isCrafted(upgrade) ? upgrade : undefined;
};
