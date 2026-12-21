import { activeEventTarget } from "@lootlog/domain/event-hero-visibility";
import { SectionCardHeader } from "@lootlog/ui/components/section-card-header";
import { useTranslation } from "react-i18next";
import { ScrollArea } from "@lootlog/ui/components/scroll-area";
import { BookOpen, Scale } from "lucide-react";
import { ScoringRulesOverview } from "./components/stats/scoring-rules-overview";
import { normalizeEventScoringRules } from "@lootlog/domain/scoring-normalization";
import { EventHeader } from "./components/header/event-header";
import { useEventEditRoute } from "./hooks/queries/use-event-edit-route";

export function EventRulesPage() {
  const { t } = useTranslation();
  const { event } = useEventEditRoute();
  const { rulebookMarkdown, scoringMode } = event ?? {};
  const hasRulebook = Boolean(rulebookMarkdown?.trim());
  const scoringRules = normalizeEventScoringRules(event?.scoringRules);

  return (
    <ScrollArea data-under-top-bar className="h-full">
      <EventHeader tab="rules" />
      {event && (
        <>
          <div className="p-5 space-y-5">
            <div className="space-y-2">
              <SectionCardHeader
                icon={BookOpen}
                title={t("events.rulesDialog.rulebookTitle")}
              />
              {hasRulebook ? (
                <div className="p-3">
                  <pre className="whitespace-pre-wrap text-sm font-sans leading-relaxed">
                    {rulebookMarkdown}
                  </pre>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  {t("events.rulesDialog.noRulebook")}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <SectionCardHeader
                icon={Scale}
                title={t("events.rulesDialog.scoringTitle")}
              />
              {scoringMode === "SIMPLE" ? (
                <p className="p-3 text-sm text-muted-foreground">
                  {t("events.scoring.summary.simple")}
                </p>
              ) : (
                <ScoringRulesOverview scoringRules={scoringRules} t={t} />
              )}
            </div>
          </div>
          <section className="px-5 pb-5 divide-y">
            {event.heroNpcs.map(activeEventTarget).map((hero) => (
              <div key={hero.id} className="space-y-2 py-4">
                <h2 className="font-semibold">{hero.npcName}</h2>
                <p className="text-sm">
                  {t(`events.guard.${hero.guardMode ?? "ASSIGNED"}`)} ·{" "}
                  {t("events.guard.pointsMultiplier")} ×
                  {hero.pointsMultiplier ?? 1} ·{" "}
                  {t("events.guard.firstSpawnPoints")}{" "}
                  {hero.firstSpawnPoints ?? t("events.guard.standard")} ·{" "}
                  {t("events.guard.firstSpawnEligibility")} ·{" "}
                  {t(
                    "events.guard.eligible." +
                      (hero.guardMode === "AUTOMATIC"
                        ? "ON_MAP"
                        : (hero.firstSpawnEligibility ?? "ASSIGNED")),
                  )}
                </p>
                <p className="text-sm text-muted-foreground">
                  {t("events.guard.rollover")} ·{" "}
                  {t("events.guard." + (hero.rollover ?? "CLEAR"))}
                </p>
                {hero.scoringRules ? (
                  <ScoringRulesOverview
                    scoringRules={normalizeEventScoringRules(hero.scoringRules)}
                    t={t}
                  />
                ) : (
                  <p className="text-sm text-muted-foreground">
                    {t("events.guard.inherit")}
                  </p>
                )}
              </div>
            ))}
          </section>
        </>
      )}
    </ScrollArea>
  );
}
