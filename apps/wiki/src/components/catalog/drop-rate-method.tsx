import {
  Collapsible,
  CollapsibleContent,
} from "@lootlog/ui/components/collapsible";
import { DisclosureTrigger } from "@/components/common/disclosure-trigger";
import { COMMUNITY_LINKS } from "@lootlog/domain/public-sites";
import { TextLink } from "@lootlog/ui/components/text-link";
import { t } from "@/i18n/messages";
import { MECHANICS_DOCUMENTATION_URL } from "@/lib/calculators";

export function DropRateMethod() {
  return (
    <Collapsible className="flex max-w-3xl flex-col gap-2">
      <p className="text-sm text-muted-foreground">
        {t("catalog.dropRatesSince", {
          since: t("catalog.dropRatesSinceDay"),
        })}
      </p>
      <DisclosureTrigger>{t("catalog.dropRateMethod.title")}</DisclosureTrigger>
      <CollapsibleContent animated>
        <div className="flex flex-col gap-2 pt-1 pb-2 text-sm text-pretty text-muted-foreground">
          <p>
            {t("catalog.dropRateMethod.perRoll", {
              since: t("catalog.dropRatesSinceDay"),
            })}
          </p>
          <p>{t("catalog.dropRateMethod.shared")}</p>
          <p>{t("catalog.dropRateMethod.fullParty")}</p>
          <p>{t("catalog.dropRateMethod.personal")}</p>
          <p>{t("catalog.dropRateMethod.estimate")}</p>
          <p>
            {t("catalog.dropRateMethod.source")}{" "}
            <TextLink
              href={MECHANICS_DOCUMENTATION_URL}
              target="_blank"
              rel="noopener noreferrer"
            >
              {t("catalog.dropRateMethod.sourceLink")}
            </TextLink>
            . {t("catalog.dropRateMethod.report")}{" "}
            <TextLink
              href={COMMUNITY_LINKS.discord}
              target="_blank"
              rel="noopener noreferrer"
            >
              {t("catalog.dropRateMethod.reportLink")}
            </TextLink>
            .
          </p>
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}
