import { compareDecisions, type DecisionComparison } from "./fight-comparison";
import { fightSeed } from "./fight-random";
import { setupOf, type Fighters } from "./fight-run";
import { type DecisionObserver, fightOnce } from "./fight-simulator";
import {
  actionOf,
  skillCost,
  takeAction,
  type SkillTerms,
} from "./fight-skills";
import { type AiReason, matchingRule, type TacticView } from "./fight-tactics";

type Move = {
  action: number;
  rule?: number;
  reason?: AiReason;
  resource?: SkillTerms["resource"];
  cost?: number;
  combo: number;
};

type Shortage = {
  action: number;
  resource: SkillTerms["resource"];
  fights: number;
};

export type FightGuide = {
  shortage?: Shortage;
  losses?: number;
  comparisons?: DecisionComparison[];
  runs: number;
  occurrences: number;
  opening: Move[];
  reactions: (Move & { fights: number })[];
};

const GUIDE_RUNS = 32;

const unfundedMove = (view: TacticView, masteryCursor: number) => {
  const { actor } = view;

  if (
    actor.mana >= actor.combatant.mana &&
    actor.energy >= actor.combatant.energy
  )
    return;

  const full = {
    ...actor,
    masteryCursor,
    mana: actor.combatant.mana,
    energy: actor.combatant.energy,
  };

  const rule = matchingRule({ ...view, actor: full });

  const plan =
    rule?.step ??
    (actor.combatant.tactics.fallback === "queue"
      ? takeAction(full, view.reach)
      : null);

  if (!plan || plan === "step" || plan === "attack") return;

  const skill = "skill" in plan ? plan.skill : plan;

  if (skill && skillCost(actor, skill) > actor[skill.resource]) return skill;
};

export const fightGuide = (settled: Fighters, seed: number): FightGuide => {
  const setup = setupOf(settled);

  const openings = new Map<
    string,
    { moves: Move[]; count: number; replaySeed: number }
  >();

  let losses = 0;
  const shortages = new Map<number, Shortage>();

  const reactions = new Map<string, Move & { fights: number }>();

  for (let run = 0; run < GUIDE_RUNS; run++) {
    const moves: Move[] = [];
    const seen = new Set<string>();

    const blocked = new Set<number>();

    const observe: DecisionObserver = (
      view,
      plan,
      rule,
      reason,
      _starter,
      cursor,
    ) => {
      const { actor } = view;

      if (actor.team !== 0) return;

      const missed = unfundedMove(view, cursor);

      if (missed) {
        blocked.add(missed.id);

        if (!shortages.has(missed.id))
          shortages.set(missed.id, {
            action: missed.id,
            resource: missed.resource,
            fights: 0,
          });
      }

      const skill = plan === "step" ? null : plan.skill;

      const action = actionOf(plan === "step" ? "step" : (skill ?? "attack"));

      const move: Move = {
        action,
        rule,
        reason,
        cost: skill ? skillCost(actor, skill) : undefined,
        resource: skill?.resource,
        combo: plan === "step" ? 0 : plan.comboSpent,
      };

      if (moves.length < 3) moves.push(move);

      if (
        rule === undefined &&
        (!reason ||
          ![
            "heal",
            "rescue",
            "anticipated",
            "restore",
            "cleanse",
            "finisher",
            "press",
            "immune",
            "reserve",
            "closing",
          ].includes(reason))
      )
        return;

      const key = JSON.stringify([action, rule, reason]);

      if (seen.has(key)) return;

      seen.add(key);
      const entry = reactions.get(key) ?? { ...move, fights: 0 };
      entry.fights++;
      reactions.set(key, entry);
    };

    const replaySeed = fightSeed(seed, run);

    const result = fightOnce(
      setup,
      replaySeed,
      undefined,
      true,
      undefined,
      observe,
    );

    if (result.winner === 1) {
      losses++;

      for (const id of blocked) {
        const shortage = shortages.get(id);

        if (shortage) shortage.fights++;
      }
    }

    if (!moves.length) continue;

    const key = JSON.stringify(moves.map((move) => move.action));
    const entry = openings.get(key) ?? { moves, count: 0, replaySeed };
    entry.count++;
    openings.set(key, entry);
  }

  const [mostCommon] = [...openings.values()].sort((a, b) => b.count - a.count);

  const opening = mostCommon?.moves ?? [];

  const [shortage] = [...shortages.values()].sort(
    (a, b) => b.fights - a.fights,
  );

  return {
    shortage: shortage?.fights ? shortage : undefined,
    losses,
    comparisons: mostCommon
      ? compareDecisions(setup, mostCommon.replaySeed, fightSeed(seed, 100_000))
      : [],
    runs: GUIDE_RUNS,
    occurrences: mostCommon?.count ?? 0,
    opening,
    reactions: [...reactions.values()]
      .filter(
        (move) =>
          !opening.some(
            (first) =>
              first.action === move.action &&
              first.rule === move.rule &&
              first.reason === move.reason,
          ),
      )
      .sort(
        (a, b) =>
          (a.rule ?? Infinity) - (b.rule ?? Infinity) || b.fights - a.fights,
      )
      .slice(0, 4),
  };
};
