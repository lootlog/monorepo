import { TextLink } from "@lootlog/ui/components/text-link";
import { CardFooterDisclosure } from "@/components/common/card-footer-disclosure";
import { t } from "@/i18n/messages";

const MENOGRAM_URL =
  "https://forum.margonem.pl/?task=forum&show=posts&id=515601";

const ITEM_MAKER_URL = "https://priw8.com/margo/item-maker";

export function ItemCreatorSources() {
  return (
    <CardFooterDisclosure title={t("itemCreator.sources")}>
      <p className="text-pretty">{t("itemCreator.sourcesDescription")}</p>
      <TextLink
        className="text-sm"
        href={MENOGRAM_URL}
        target="_blank"
        rel="noopener noreferrer"
      >
        {t("itemCreator.menogram")}
      </TextLink>
      <TextLink
        className="text-sm"
        href={ITEM_MAKER_URL}
        target="_blank"
        rel="noopener noreferrer"
      >
        {t("itemCreator.itemMaker")}
      </TextLink>
    </CardFooterDisclosure>
  );
}
