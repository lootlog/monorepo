import { BetaBadge } from "@/components/common/beta-badge";
import { useItemComparison } from "@/contexts/item-comparison-context";
import type { WikiSection } from "@/navigation/wiki-navigation";
import { WikiNavigationCount } from "./wiki-navigation-count";

export function WikiSectionBadge({ section }: { section: WikiSection }) {
  const comparison = useItemComparison();

  if (section.link.to === "/compare") {
    return <WikiNavigationCount count={comparison.items.length} />;
  }

  return section.link.to === "/simulator/build-finder" ? <BetaBadge /> : null;
}
