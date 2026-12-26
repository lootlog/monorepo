import { ChevronLink } from "@lootlog/ui/components/chevron-link";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";

type FullRankingLinkProps = {
  guildId: string;
  target: "ranking" | "npcs";
};

export function FullRankingLink({ guildId, target }: FullRankingLinkProps) {
  const { t } = useTranslation();

  return (
    <ChevronLink
      className="max-[28rem]:w-8 max-[28rem]:justify-center"
      render=<Link
        to={`/$guildId/stats/${target}`}
        params={{ guildId }}
        search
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
