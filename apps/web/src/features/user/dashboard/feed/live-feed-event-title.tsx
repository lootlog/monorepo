import { formatLevel } from "@lootlog/domain/profession";
import { WORKSPACE_LIST_TITLE_CLASS } from "@lootlog/ui/lib/list-tile";
import { cn } from "cn";
import { TextLink } from "@lootlog/ui/components/text-link";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import type { FeedGroup } from "./live-feed-state";

type Props = {
  loot: FeedGroup["loots"][number] | undefined;
  kill: FeedGroup["kill"];
  npc: FeedGroup["loots"][number]["npc"];
};

export function LiveFeedEventTitle({ loot, kill, npc }: Props) {
  const { t } = useTranslation();
  const name = npc?.name ?? t("statistics.feedLoot");

  const target = loot ? (
    <Link
      to="/$guildId"
      params={{ guildId: loot.guild.vanityUrl ?? loot.guild.id }}
      search={{ lootId: loot.lootId }}
    />
  ) : (
    <Link
      to="/$guildId/stats/npcs/$npcId"
      params={{
        guildId: kill?.guild.vanityUrl ?? kill?.guild.id ?? "",
        npcId: String(npc?.id ?? ""),
      }}
    />
  );

  return (
    <TextLink
      data-slot="loot-npc-name"
      className={cn("min-w-0 text-foreground", WORKSPACE_LIST_TITLE_CLASS)}
      aria-label={t(loot ? "statistics.feedLootOf" : "statistics.feedKill", {
        name,
      })}
      render={target}
    >
      {name}
      {npc?.lvl !== null && npc?.lvl !== undefined && (
        <>
          {" "}
          <span className="whitespace-nowrap text-xs font-medium tabular-nums text-muted-foreground">
            {formatLevel(npc.lvl, npc.prof)}
          </span>
        </>
      )}
    </TextLink>
  );
}
