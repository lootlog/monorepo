import { Badge } from "@lootlog/ui/components/badge";
import { t } from "@/i18n/messages";

export function BetaBadge() {
  return (
    <Badge variant="tinted" size="sm" className="uppercase">
      {t("common.beta")}
    </Badge>
  );
}
