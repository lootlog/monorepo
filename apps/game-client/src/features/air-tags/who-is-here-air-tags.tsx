import { useEffect } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "@/i18n/translation";
import { cn } from "cn";
import { getLootlogHostPortalThemeClassName } from "@/components/ui/theme-boundary";
import { refreshWhoIsHereScroll } from "@/lib/margonem-runtime/adapters/who-is-here-runtime-adapter";
import { useWhoIsHereAirTagEnemies } from "./use-who-is-here-air-tag-enemies";
import { WhoIsHereAirTagRow } from "./who-is-here-air-tag-row";

export function WhoIsHereAirTags() {
  const { t } = useTranslation("settings");
  const { enemies, host, now } = useWhoIsHereAirTagEnemies();

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- refreshes Margonem's who-is-here scroll container when the rows change
  useEffect(() => {
    refreshWhoIsHereScroll();
  }, [enemies.length]);

  if (!host) return null;
  const title = t("airTags.whoIsHereTitle");

  return createPortal(
    <section
      aria-label={title}
      className={cn(getLootlogHostPortalThemeClassName(), "ll:mt-1")}
    >
      <div className="c-line" />
      <h3 className="ll:mb-1 ll:text-center ll:text-xs ll:font-bold ll:text-game-heading">
        {title} ({enemies.length})
      </h3>
      {enemies.map((enemy) => (
        <WhoIsHereAirTagRow key={enemy.targetId} enemy={enemy} now={now} />
      ))}
    </section>,
    host,
  );
}
