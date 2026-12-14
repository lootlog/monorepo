import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Tabs, TabsContent } from "@lootlog/ui/components/tabs";
import { ShareLinkButton } from "@/components/common/share-link-button";
import { EquipmentSetEditor } from "@/components/equipment/equipment-set-editor";
import { SetItemPickerProvider } from "@/components/equipment/set-item-picker-provider";
import { FightAnalysis } from "@/components/fight/fight-analysis";
import { FightCharacterStats } from "@/components/fight/fight-character-stats";
import { FightEmptyState } from "@/components/fight/fight-empty-state";
import { FightFighters } from "@/components/fight/fight-fighters";
import { FightHighlights } from "@/components/fight/fight-highlights";
import { FightList } from "@/components/fight/fight-list";
import { FightMasteryOptimizer } from "@/components/fight/fight-mastery-optimizer";
import { FightOutcome } from "@/components/fight/fight-outcome";
import { FightReplay } from "@/components/fight/fight-replay";
import { FightResults } from "@/components/fight/fight-results";
import { FightSetup } from "@/components/fight/fight-setup";
import { FightSide } from "@/components/fight/fight-side";
import { FightToolbar } from "@/components/fight/fight-toolbar";
import { useEquipmentSet } from "@/contexts/equipment-set-context";
import { fightBlocker, useFighterProfile } from "@/hooks/use-fighter-profile";
import { useSharedStoredState } from "@/hooks/use-shared-stored-state";
import { t } from "@/i18n/messages";
import { wikiPageHead } from "@/lib/link-preview";
import {
  encodeEquipmentSet,
  EQUIPMENT_SET_PARAM,
  OPPONENT_SET_PARAM,
} from "@lootlog/domain/equipment-set";
import { STORED_OPPONENT } from "@/lib/fight/fight-opponent";
import { fightHighlights } from "@/lib/fight/fight-highlights";
import {
  DEFAULT_FIGHT_LIST_VIEW,
  listFights,
  type FightListView,
} from "@/lib/fight/fight-list";
import {
  DEFAULT_FIGHT_STARTER,
  DEFAULT_SIMULATION_RUNS,
  runFight,
  sampleFight,
  type FightSample,
  type Fighters,
} from "@/lib/fight/fight-run";
import { randomSeed } from "@/lib/fight/fight-random";
import { startFightScorer } from "@/lib/fight/fight-scorer";
import type { FightSummary } from "@/lib/fight/fight-summary";
import { TacticUsageContext } from "@/contexts/tactic-usage-context";
import type { BattleTactics } from "@lootlog/domain/battle-tactics";

export const Route = createFileRoute("/fight")({
  component: FightRoute,
  head: () =>
    wikiPageHead({
      path: "/fight",
      title: t("fightPage.title"),
      description: t("fightPage.description"),
      noindex: true,
    }),
  validateSearch: (search: { tab?: unknown }): { tab?: FightTab } =>
    isFightTab(search.tab) && search.tab !== "analysis"
      ? { tab: search.tab }
      : {},
});

type FightTab = "analysis" | "mine" | "opponent";

type SimulatedFight = {
  fighters: Fighters;
  sets: string;
  tactics: { mine: BattleTactics; opponent: BattleTactics };
  summary: FightSummary;
};

type Replay = { index: number; sample: FightSample };

const replayOf = (simulated: SimulatedFight, index: number): Replay | null => {
  const fight = simulated.summary.fights[index];

  return fight
    ? { index, sample: sampleFight(simulated.fighters, fight.seed) }
    : null;
};

const isFightTab = (value: unknown): value is FightTab =>
  value === "analysis" || value === "mine" || value === "opponent";

const useFightTab = () => {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const tab = search.tab ?? "analysis";

  const setTab = (next: FightTab) =>
    void navigate({
      search: next === "analysis" ? {} : { tab: next },
      replace: true,
    });

  return [tab, setTab] as const;
};

function FightRoute() {
  const { set: mySet } = useEquipmentSet();
  const [opponentSet, updateOpponent] = useSharedStoredState(STORED_OPPONENT);
  const mine = useFighterProfile(mySet);
  const opponent = useFighterProfile(opponentSet);
  const [tab, setTab] = useFightTab();
  const [runs, setRuns] = useState(DEFAULT_SIMULATION_RUNS);
  const [levelAdvantage, setLevelAdvantage] = useState(true);
  const [starter, setStarter] = useState(DEFAULT_FIGHT_STARTER);
  const [progress, setProgress] = useState<number | null>(null);
  const [isLearning, setIsLearning] = useState(false);
  const [simulated, setSimulated] = useState<SimulatedFight | null>(null);
  const [view, setView] = useState<FightListView>(DEFAULT_FIGHT_LIST_VIEW);
  const [replay, setReplay] = useState<Replay | null>(null);
  const running = useRef<AbortController | null>(null);

  const encodedSets = {
    [EQUIPMENT_SET_PARAM]: encodeEquipmentSet(mySet),
    [OPPONENT_SET_PARAM]: encodeEquipmentSet(opponentSet),
  };

  const sets = [...Object.values(encodedSets), levelAdvantage, starter].join(
    "|",
  );

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- stops the running simulation loop when the page unmounts
  useEffect(() => () => running.current?.abort(), []);

  const blocker = fightBlocker(mine, opponent);

  const fighters =
    blocker === null && mine.profile && opponent.profile
      ? {
          mine: mine.profile,
          opponent: opponent.profile,
          names: {
            mine: t("fightPage.myName"),
            opponent: t("fightPage.opponentName"),
          },
          levelAdvantage,
          starter,
        }
      : null;

  const simulate = async () => {
    if (!fighters) return;

    running.current?.abort();
    const controller = new AbortController();
    running.current = controller;
    setTab("analysis");
    setProgress(0);

    const scorer = startFightScorer(controller.signal, setIsLearning);

    const fought = await runFight(fighters, {
      runs,
      seed: randomSeed(),
      signal: controller.signal,
      settle: scorer.settle,
      onProgress: setProgress,
    })
      .catch(() => null)
      .finally(scorer.close);

    if (running.current === controller) {
      running.current = null;
      setProgress(null);
    }

    if (!fought) return;

    const next = {
      ...fought,
      sets,
      tactics: { mine: mySet.tactics, opponent: opponentSet.tactics },
    };

    setSimulated(next);
    setView(DEFAULT_FIGHT_LIST_VIEW);
    setReplay(replayOf(next, 0));
  };

  const order = simulated ? listFights(simulated.summary.fights, view) : [];
  const position = replay ? order.indexOf(replay.index) : -1;

  const selectFight = (index: number | undefined) => {
    if (simulated && index !== undefined) setReplay(replayOf(simulated, index));
  };

  const stepTo = (offset: number) => {
    const target = order[position + offset];

    return position >= 0 && target !== undefined
      ? () => selectFight(target)
      : null;
  };

  const ignoredSkills = [
    ...(mine.profile?.ignoredActives ?? []),
    ...(opponent.profile?.ignoredActives ?? []),
  ];

  const notes = [
    ...(simulated && simulated.sets !== sets ? [t("fightPage.stale")] : []),
    ...(ignoredSkills.length > 0
      ? [t("fightPage.ignoredSkills", { skills: ignoredSkills.join(", ") })]
      : []),
    t("fightPage.limits"),
  ];

  const usageOf = (side: "mine" | "opponent", team: number) =>
    simulated
      ? {
          tactics: simulated.tactics[side],
          uses: simulated.summary.fighters[team]?.averageRuleUses ?? new Map(),
        }
      : null;

  const fightersCard = (
    <>
      <FightFighters
        opponentSet={opponentSet}
        updateOpponent={updateOpponent}
        onEdit={setTab}
      />
      <FightMasteryOptimizer fighters={fighters} inputs={sets} />
    </>
  );

  const characterStats = (
    <FightCharacterStats mine={mine.profile} opponent={opponent.profile} />
  );

  return (
    <Tabs
      value={tab}
      onValueChange={(value) => {
        if (isFightTab(value)) setTab(value);
      }}
      className="gap-0 pb-10 2xl:pb-0"
    >
      <h1 className="sr-only">{t("fightPage.title")}</h1>
      <FightToolbar
        runs={runs}
        onRunsChange={setRuns}
        levelAdvantage={levelAdvantage}
        onLevelAdvantageChange={setLevelAdvantage}
        starter={starter}
        onStarterChange={setStarter}
        progress={progress}
        isLearning={isLearning}
        canSimulate={fighters !== null}
        onSimulate={simulate}
        onCancel={() => running.current?.abort()}
        share={<ShareLinkButton path="/fight" params={encodedSets} />}
      />
      <TabsContent value="analysis">
        {simulated ? (
          <FightAnalysis
            fighters={fightersCard}
            characterStats={characterStats}
            outcome={<FightOutcome summary={simulated.summary} notes={notes} />}
            results={
              <FightResults
                summary={simulated.summary}
                selectedLengths={view.lengths}
                onSelectLengths={(lengths) =>
                  setView({
                    ...view,
                    lengths:
                      view.lengths?.from === lengths.from &&
                      view.lengths.to === lengths.to
                        ? null
                        : lengths,
                  })
                }
              />
            }
            fights={
              <>
                <FightHighlights
                  highlights={fightHighlights(simulated.summary.fights)}
                  selected={replay?.index ?? null}
                  onSelect={selectFight}
                />
                <div className="min-h-0 flex-1">
                  <FightList
                    fights={simulated.summary.fights}
                    order={order}
                    view={view}
                    onViewChange={setView}
                    selected={replay?.index ?? null}
                    onSelect={selectFight}
                  />
                </div>
              </>
            }
            replay={
              replay ? (
                <FightReplay
                  key={replay.index}
                  index={replay.index}
                  sample={replay.sample}
                  onPrevious={stepTo(-1)}
                  onNext={stepTo(1)}
                />
              ) : null
            }
          />
        ) : (
          <FightSetup
            fighters={fightersCard}
            characterStats={characterStats}
            emptyState={
              <FightEmptyState blocker={blocker} onSimulate={simulate} />
            }
          />
        )}
      </TabsContent>
      <TabsContent value="mine" className="pt-4">
        <TacticUsageContext value={usageOf("mine", 0)}>
          <FightSide />
        </TacticUsageContext>
      </TabsContent>
      <TabsContent value="opponent" className="pt-4">
        <EquipmentSetEditor set={opponentSet} update={updateOpponent}>
          <SetItemPickerProvider>
            <TacticUsageContext value={usageOf("opponent", 1)}>
              <FightSide />
            </TacticUsageContext>
          </SetItemPickerProvider>
        </EquipmentSetEditor>
      </TabsContent>
    </Tabs>
  );
}
