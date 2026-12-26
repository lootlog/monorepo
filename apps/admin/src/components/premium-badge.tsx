import { Badge } from "@lootlog/ui/components/badge";
import { text } from "@/lib/messages";

export function PremiumBadge({ granted }: { granted: boolean | null }) {
  if (granted === null)
    return <Badge variant="outline">{text.premiumUnavailable}</Badge>;

  return (
    <Badge variant={granted ? "ready" : "secondary"}>
      {granted ? text.premiumOn : text.premiumOff}
    </Badge>
  );
}
