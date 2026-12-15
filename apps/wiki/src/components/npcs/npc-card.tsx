import { Link } from "@tanstack/react-router";
import type { CatalogNpcDtoOutput } from "@lootlog/client/catalog";
import { NPC_TYPE_TEXT_CLASS } from "@lootlog/ui/lib/npc-type-colors";
import { cn } from "cn";
import { History, MapPin } from "lucide-react";
import { Badge } from "@lootlog/ui/components/badge";
import { t } from "@/i18n/messages";
import { isRecentCatalogDay } from "@/lib/catalog-days";
import { pluralForm } from "@/lib/plural";
import { NpcPortrait } from "@/components/common/npc-portrait";
import { HighlightedText } from "@/components/highlighted-text";
import { TruncatedText } from "@/components/truncated-text";
import { npcPageParams } from "@/lib/catalog-links";
import { npcLevel } from "@/lib/npc-summary";
import { npcKindColorStyle, npcKindLabel, npcKindOf } from "@/lib/npc-types";
import { ITEM_ROW_CLASS } from "@/lib/item-list-layout";
import { LIST_TILE_HOVER_CLASS } from "@lootlog/ui/lib/list-tile";

type NpcCardProps = {
  npc: CatalogNpcDtoOutput;
  highlight?: string;
};

export function NpcCard({ npc, highlight = "" }: NpcCardProps) {
  const kind = npcKindOf(npc);
  const color = kind && npcKindColorStyle(kind);
  const level = npcLevel(npc);
  const [location, ...otherLocations] = npc.locations;
  const formerLevel = npc.formerLevels.at(-1)?.lvl;
  const isNew = npc.firstSeenOn !== null && isRecentCatalogDay(npc.firstSeenOn);

  return (
    <article
      data-list-tile
      style={color}
      className={cn("relative", ITEM_ROW_CLASS, LIST_TILE_HOVER_CLASS)}
    >
      <NpcPortrait
        key={npc.icon}
        icon={npc.icon}
        size="xs"
        className="rounded-md border-2 border-(--npc-type,var(--border))/60"
      />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <Link
          to="/npcs/$npcSlug"
          params={npcPageParams(npc)}
          className={cn(
            "flex min-w-0 text-sm/tight font-semibold outline-none after:absolute after:inset-0 hover:underline focus-visible:underline focus-visible:after:ring-2 focus-visible:after:ring-ring",
            color ? NPC_TYPE_TEXT_CLASS : "text-foreground",
          )}
        >
          <TruncatedText label={npc.name}>
            <HighlightedText text={npc.name} query={highlight} />
          </TruncatedText>
        </Link>
        <div className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
          {level ? (
            <span className="shrink-0 tabular-nums">{level}</span>
          ) : null}
          {kind ? <span className="shrink-0">{npcKindLabel(kind)}</span> : null}
          {location ? (
            <span className="flex min-w-0 items-center gap-1">
              <MapPin aria-hidden="true" className="size-3 shrink-0" />
              <TruncatedText label={location.map} className="min-w-0" />
              {otherLocations.length > 0 ? (
                <span className="shrink-0">
                  {t(`npcs.moreMaps.${pluralForm(otherLocations.length)}`, {
                    count: otherLocations.length,
                  })}
                </span>
              ) : null}
            </span>
          ) : null}
        </div>
      </div>
      {isNew || formerLevel !== undefined ? (
        <div className="flex shrink-0 flex-col items-end gap-1 text-xs text-muted-foreground">
          {isNew ? (
            <Badge variant="tinted" size="sm">
              {t("npcs.newBadge")}
            </Badge>
          ) : null}
          {formerLevel !== undefined ? (
            <span className="flex items-center gap-1 tabular-nums">
              <History aria-hidden="true" className="size-3" />
              {t("npcs.formerLevelShort", { level: formerLevel })}
            </span>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}
