import type { KilledNpcType } from "@/constants/npc";
import { ChevronLink } from "@lootlog/ui/components/chevron-link";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";

type FullRankingLinkProps = {
  guildId: string;
  npcType: KilledNpcType;
  target: "ranking" | "npcs";
};

export function FullRankingLink({
  guildId,
  target,
  npcType,
}: FullRankingLinkProps) {
  const { t } = useTranslation();

  return (
    <ChevronLink
      className="max-[28rem]:w-8 max-[28rem]:justify-center"
      render=<Link
        from="/$guildId/stats/kills"
        to={`/$guildId/stats/${target}`}
        params={{ guildId }}
        search={(current) => ({
          ...current,
          sort: target === "ranking" ? npcType : undefined,
          asc: undefined,
          page: undefined,
          npcType: target === "npcs" ? npcType : undefined,
        })}
      />
    >
      <span className="max-[28rem]:sr-only">
        {target === "ranking"
          ? t("kills.memberRanking.viewAll")
          : t("kills.topNpcs.viewAll")}
      </span>
    </ChevronLink>
  );
}
