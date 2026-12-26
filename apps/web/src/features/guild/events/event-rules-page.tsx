import { EmptyState } from "@lootlog/ui/components/empty-state";
import { activeEventTarget } from "@lootlog/domain/event-hero-visibility";
import { SectionCardHeader } from "@lootlog/ui/components/section-card-header";
import type { TFunction } from "i18next";
import { Fragment } from "react";
import { useTranslation } from "react-i18next";
import type { EventHeroNpc } from "@/lib/api/event-types";
import { formatPoints } from "./utils/format-points";
import { ScrollArea } from "@lootlog/ui/components/scroll-area";
import { BookOpen, Scale } from "lucide-react";
import { ScoringRulesOverview } from "./components/stats/scoring-rules-overview";
import { normalizeEventScoringRules } from "@lootlog/domain/scoring-normalization";
import { EventHeader } from "./components/header/event-header";
import { useEventEditRoute } from "./hooks/queries/use-event-edit-route";

const getHeroRules = (
  hero: EventHeroNpc,
  t: TFunction,
): Array<[label: string, value: string]> => {
  const automatic = hero.guardMode === "AUTOMATIC";

  return [
    [
      t("events.guard.guardMode"),
      t(`events.guard.${hero.guardMode ?? "ASSIGNED"}`),
    ],
    [
      t("events.guard.pointsMultiplier"),
      `×${formatPoints(hero.pointsMultiplier ?? 1)}`,
    ],
    [
      t("events.guard.firstSpawnPoints"),
      hero.firstSpawnPoints === null || hero.firstSpawnPoints === undefined
        ? t("events.guard.standard")
        : formatPoints(hero.firstSpawnPoints),
    ],
    [
      t("events.guard.firstSpawnEligibility"),
      t(
        `events.guard.eligible.${automatic ? "ON_MAP" : (hero.firstSpawnEligibility ?? "ASSIGNED")}`,
      ),
    ],
    ...(automatic
      ? []
      : [
          [
            t("events.guard.rollover"),
            t(`events.guard.${hero.rollover ?? "CLEAR"}`),
          ] satisfies [string, string],
        ]),
  ];
};

export function EventRulesPage() {
  const { t } = useTranslation();
  const { event } = useEventEditRoute();
  const { rulebookMarkdown, scoringMode } = event ?? {};
  const hasRulebook = Boolean(rulebookMarkdown?.trim());
  const scoringRules = normalizeEventScoringRules(event?.scoringRules);

  return (
    <ScrollArea data-under-top-bar className="h-full">
      <EventHeader tabbed />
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
                <EmptyState
                  compact
                  scene="history"
                  icon={BookOpen}
                  title={t("events.rulesDialog.noRulebook")}
                />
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
                <dl className="grid gap-x-4 gap-y-1 text-sm sm:grid-cols-[auto_1fr]">
                  {getHeroRules(hero, t).map(([label, value]) => (
                    <Fragment key={label}>
                      <dt className="text-muted-foreground">{label}</dt>
                      <dd>{value}</dd>
                    </Fragment>
                  ))}
                </dl>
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
