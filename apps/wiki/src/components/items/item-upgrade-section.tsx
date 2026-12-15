import type { CatalogItemDtoOutput } from "@lootlog/client/catalog";
import { ArticleSection } from "@/components/article/article-section";
import { ArticleSubsection } from "@/components/article/article-subsection";
import { t } from "@/i18n/messages";
import {
  type ItemUpgrade,
  upgradeBonusOptions,
} from "@lootlog/domain/item-upgrade";
import type { StatChange } from "@/lib/stat-changes";
import { ItemUpgradeBonusPicker } from "./item-upgrade-bonus-picker";
import { ItemUpgradeChanges } from "./item-upgrade-changes";
import { ItemUpgradeSteps } from "./item-upgrade-steps";

type ItemUpgradeSectionProps = {
  item: CatalogItemDtoOutput;
  upgrade: ItemUpgrade;
  changes: ReadonlyArray<StatChange>;
  onChange: (upgrade: ItemUpgrade) => void;
};

export function ItemUpgradeSection({
  item,
  upgrade,
  changes,
  onChange,
}: ItemUpgradeSectionProps) {
  const bonuses = upgradeBonusOptions(item);

  return (
    <ArticleSection
      id="item-upgrade"
      title={t("upgrade.label")}
      description={t("upgrade.description")}
    >
      <ItemUpgradeSteps
        itemLevel={item.lvl}
        value={upgrade.level}
        onChange={(level) =>
          onChange({
            ...upgrade,
            level,
            bonus: level === 5 ? upgrade.bonus : undefined,
          })
        }
      />

      {bonuses.length > 0 ? (
        <ArticleSubsection
          id="item-upgrade-bonus"
          title={t("upgrade.bonus")}
          description={t("upgrade.bonusDescription")}
        >
          <ItemUpgradeBonusPicker
            options={bonuses}
            value={upgrade.bonus}
            onChange={(bonus) =>
              onChange(
                bonus
                  ? { ...upgrade, level: 5, bonus }
                  : { ...upgrade, bonus: undefined },
              )
            }
          />
        </ArticleSubsection>
      ) : null}

      <ArticleSubsection
        id="item-upgrade-changes"
        title={t("upgrade.changes")}
        live
      >
        <ItemUpgradeChanges changes={changes} />
      </ArticleSubsection>
    </ArticleSection>
  );
}
