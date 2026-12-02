import { ChevronDown } from "lucide-react";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@lootlog/ui/components/collapsible";
import { TextLink } from "@lootlog/ui/components/text-link";
import { t } from "@/i18n/messages";

const MENOGRAM_URL =
  "https://forum.margonem.pl/?task=forum&show=posts&id=515601";

const ITEM_MAKER_URL = "https://margo-item-maker.vercel.app/";

export function ItemCreatorSources() {
  return (
    <Collapsible className="rounded-xl border border-border px-4 py-1.5">
      <CollapsibleTrigger className="group/sources flex h-9 w-full items-center gap-2 rounded-md px-1 text-left text-sm font-medium text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <ChevronDown
          aria-hidden="true"
          className="size-4 shrink-0 -rotate-90 text-muted-foreground transition-[rotate] duration-200 ease-out group-data-panel-open/sources:rotate-0 motion-reduce:transition-none"
        />
        {t("itemCreator.sources")}
      </CollapsibleTrigger>
      <CollapsibleContent className="h-(--collapsible-panel-height) overflow-hidden transition-[height] duration-200 ease-out data-ending-style:h-0 data-starting-style:h-0 motion-reduce:transition-none">
        <div className="flex flex-col gap-2 px-1 pt-1 pb-2 text-sm text-muted-foreground">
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
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}
