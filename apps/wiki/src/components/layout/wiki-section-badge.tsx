import { BetaBadge } from "@/components/common/beta-badge";
import { useItemComparison } from "@/contexts/item-comparison-context";
import { useRunningTools } from "@/hooks/use-running-tools";
import { t } from "@/i18n/messages";
import type { WikiSection } from "@/navigation/wiki-navigation";
import { WikiNavigationCount } from "./wiki-navigation-count";
import { WikiRunningBadge } from "./wiki-running-badge";

export function WikiSectionBadge({ section }: { section: WikiSection }) {
  const comparison = useItemComparison();
  const running = useRunningTools();

  switch (section.link.to) {
    case "/compare":
      return <WikiNavigationCount count={comparison.items.length} />;
    case "/simulator":
      return running.fight === null ? null : (
        <WikiRunningBadge
          share={running.fight}
          label={t("navigation.fightRunning", { share: running.fight })}
        />
      );
    case "/simulator/build-finder":
      return running.buildFinder === null ? (
        <BetaBadge />
      ) : (
        <WikiRunningBadge
          share={running.buildFinder}
          label={t("navigation.buildFinderRunning", {
            share: running.buildFinder,
          })}
        />
      );
    default:
      return null;
  }
}
