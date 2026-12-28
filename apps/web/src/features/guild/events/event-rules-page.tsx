import { activeEventTarget } from "@lootlog/domain/event-hero-visibility";
import { SectionCardHeader } from "@lootlog/ui/components/section-card-header";
import type { TFunction } from "i18next";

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
          <div className="divide-y border-b">
            <div className="min-w-0">
              <SectionCardHeader
                icon={BookOpen}
                title={t("events.rulesDialog.rulebookTitle")}
              />
              {hasRulebook ? (
                <div className="max-w-[50rem] px-3 py-4 sm:px-4">
                  <pre className="whitespace-pre-wrap wrap-anywhere text-sm font-sans leading-relaxed">
                    {rulebookMarkdown}
                  </pre>
                </div>
              ) : (
                <p className="px-3 py-4 text-sm text-muted-foreground sm:px-4">
                  {t("events.rulesDialog.noRulebook")}
                </p>
              )}
            </div>

            <div className="min-w-0">
              <SectionCardHeader
                icon={Scale}
                title={t("events.rulesDialog.scoringTitle")}
              />
              {scoringMode === "SIMPLE" ? (
                <p className="px-3 py-4 text-sm sm:px-4">
                  {t("events.scoring.summary.simple")}
                </p>
              ) : (
                <ScoringRulesOverview scoringRules={scoringRules} t={t} />
              )}
            </div>
          </div>
          <section className="@container/rules grid grid-cols-1 divide-y">
            {event.heroNpcs.map(activeEventTarget).map((hero) => (
              <div key={hero.id} className="space-y-3 px-3 py-4 sm:px-4">
                <h2 className="text-sm font-semibold wrap-anywhere">
                  {hero.npcName}
                </h2>
                <dl className="grid gap-x-4 gap-y-2 text-sm @min-[60rem]/rules:grid-cols-5">
                  {getHeroRules(hero, t).map(([label, value]) => (
                    <div
                      key={label}
                      className="grid grid-cols-2 gap-x-3 @min-[60rem]/rules:grid-cols-1 @min-[60rem]/rules:gap-y-1"
                    >
                      <dt className="text-xs leading-5 text-muted-foreground">
                        {label}
                      </dt>
                      <dd className="text-right font-medium tabular-nums @min-[60rem]/rules:text-left">
                        {value}
                      </dd>
                    </div>
                  ))}
                </dl>
                {hero.scoringRules ? (
                  <ScoringRulesOverview
                    scoringRules={normalizeEventScoringRules(hero.scoringRules)}
                    t={t}
                  />
                ) : (
                  <p className="text-xs text-muted-foreground">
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
