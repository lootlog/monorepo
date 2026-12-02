import { Slider } from "@lootlog/ui/components/slider";
import { StatsTile } from "@lootlog/ui/components/stats-tile";
import { StatsTileGrid } from "@lootlog/ui/components/stats-tile-grid";
import { ArticleSection } from "@/components/article/article-section";
import { t } from "@/i18n/messages";
import type { StatChange } from "@/lib/stat-changes";
import { ItemUpgradeChanges } from "./item-upgrade-changes";

type ItemReforgeSectionProps = {
  itemLevel: number;
  reforges: number;
  value: number;
  changes: ReadonlyArray<StatChange>;
  onChange: (reforge: number) => void;
};

export function ItemReforgeSection({
  itemLevel,
  reforges,
  value,
  changes,
  onChange,
}: ItemReforgeSectionProps) {
  return (
    <div className="flex flex-col gap-8">
      <ArticleSection
        id="item-reforge"
        title={t("reforge.label")}
        description={t("reforge.description")}
      >
        <div className="flex items-center gap-4">
          <span className="w-16 shrink-0 text-sm text-muted-foreground tabular-nums">
            {t("common.levelShort", { level: itemLevel })}
          </span>
          <Slider
            aria-label={t("reforge.label")}
            aria-valuetext={t("common.levelShort", {
              level: itemLevel + value,
            })}
            min={0}
            max={reforges}
            step={1}
            value={[value]}
            onValueChange={(next) => {
              const [target] = Array.isArray(next) ? next : [next];

              if (target !== undefined) onChange(target);
            }}
            className="min-w-0 flex-1"
          />
          <span className="w-16 shrink-0 text-right text-sm text-muted-foreground tabular-nums">
            {t("common.levelShort", { level: itemLevel + reforges })}
          </span>
        </div>
        <StatsTileGrid framed aria-live="polite" className="sm:grid-cols-3">
          <StatsTile label={t("upgrade.itemLevel")} value={itemLevel} />
          <StatsTile
            label={t("reforge.reforgedLevel")}
            value={
              <>
                {itemLevel + value}
                {value > 0 ? (
                  <span className="ml-1.5 text-xs font-semibold text-signal-ready">
                    {t("reforge.times", { count: value })}
                  </span>
                ) : null}
              </>
            }
          />
          <StatsTile
            label={t("reforge.available")}
            value={`${value}/${reforges}`}
          />
        </StatsTileGrid>
      </ArticleSection>

      <section
        aria-labelledby="item-reforge-changes"
        className="flex flex-col gap-3"
      >
        <h3
          id="item-reforge-changes"
          className="text-base font-semibold text-foreground"
        >
          {t("reforge.changes")}
        </h3>
        <ItemUpgradeChanges
          changes={changes}
          emptyText={t("reforge.noChanges")}
        />
      </section>
    </div>
  );
}
