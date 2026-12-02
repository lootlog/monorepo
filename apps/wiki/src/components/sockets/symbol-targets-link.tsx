import { Link } from "@tanstack/react-router";
import { ChevronLink } from "@lootlog/ui/components/chevron-link";
import { t } from "@/i18n/messages";
import { symbolTargetsSearch } from "@/lib/symbol-targets";

export function SymbolTargetsLink({ symbolStat }: { symbolStat: string }) {
  return (
    <ChevronLink
      className="self-start"
      render={<Link to="/items" search={symbolTargetsSearch(symbolStat)} />}
    >
      {t("socket.targets")}
    </ChevronLink>
  );
}
