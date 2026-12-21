import type { FightSetup } from "./fight-events";
import { learnFromLoss } from "./fight-loss-review";
import { fightSeed } from "./fight-random";
import { fightOnce } from "./fight-simulator";
import { fitsPlan, type PracticePlan, type AiPolicy } from "./fight-skills";
import type { Combatant } from "./fight-state";
import { OPPONENT_STYLES, practiceStyle } from "./fight-styles";
import book from "./self-play.json";

const plans: Readonly<Record<string, PracticePlan>> = book;

const transferredPlans = (
  actor: Combatant,
  rival: Combatant,
  start: AiPolicy,
) => {
  const preferred = actor.profession + ":" + rival.profession;

  return Object.entries(plans)
    .sort(([a], [b]) => Number(b === preferred) - Number(a === preferred))
    .flatMap(([key, plan]) =>
      key.startsWith(actor.profession + ":") && fitsPlan(actor, plan, start)
        ? [{ ...start, ...plan, fromSelfPlay: key }]
        : [],
    )
    .slice(0, 3);
};

const SCREEN = 48;

const CONFIRM = 144;

type Outcome = { win: number; loss: number };

const score = (a: Outcome, b: Outcome) => a.win - b.win || b.loss - a.loss;

export const practiceDuel = (
  setup: FightSetup,
  seat: number,
  start: AiPolicy,
  current: AiPolicy,
  sparring: AiPolicy,
) => {
  const actor = setup.teams[seat]?.[0];
  const rival = setup.teams[1 - seat]?.[0];

  if (
    !actor ||
    !rival ||
    !actor.tactics.actives.some((skill) => !start.idle.has(skill.id))
  )
    return current;

  const incumbent: AiPolicy = {
    ...current,
    planAhead: "danger",
    estimate: rival,
  };

  const alternate = {
    ...rival,
    tactics: {
      ...rival.tactics,
      rules: [],
      fallback: "ai" as const,
      aiDepth: "fast" as const,
      policy: sparring,
    },
  };

  const styles = OPPONENT_STYLES.map((style) => practiceStyle(rival, style));
  const opponents = [rival, alternate, ...styles];

  const matches = (policy: AiPolicy) => {
    const learner = {
      ...actor,
      tactics: { ...actor.tactics, policy: { ...policy, estimate: rival } },
    };

    return opponents.map((other) => ({
      ...setup,
      teams: seat === 0 ? [[learner], [other]] : [[other], [learner]],
    }));
  };

  const sample = (policy: AiPolicy, count: number, seed: number) => {
    const trials = matches(policy);
    const outcomes: Outcome[] = [];

    for (let run = 0; run < count; run++) {
      const match = trials[run % trials.length];

      if (!match) break;
      const { winner } = fightOnce(match, fightSeed(seed, run));
      outcomes.push({
        win: Number(winner === seat),
        loss: Number(winner !== null && winner !== seat),
      });
    }

    return outcomes;
  };

  const lesson = learnFromLoss(matches(incumbent), seat);
  const priors = transferredPlans(actor, rival, start);
  const adaptive: AiPolicy = { ...incumbent, adaptStyle: true };

  const options: AiPolicy[] = [
    adaptive,
    { ...incumbent, planAhead: "closing" },
    ...(lesson ? [{ ...incumbent, lesson }] : []),
    ...priors.map((policy) => ({ ...policy, planAhead: "danger" as const })),
  ];

  const screen = (policy: AiPolicy) =>
    sample(policy, SCREEN, 0xe912be42).reduce(
      (a, b) => ({ win: a.win + b.win, loss: a.loss + b.loss }),
      { win: 0, loss: 0 },
    );

  let best = screen(incumbent);
  let selected: AiPolicy | undefined;

  for (const policy of options) {
    const result = screen(policy);

    if (score(result, best) > 0) {
      best = result;
      selected = policy;
    }
  }

  if (!selected) return incumbent;
  const baseline = sample(incumbent, CONFIRM, 0x56372de1);
  const candidate = sample(selected, CONFIRM, 0x56372de1);
  let gains = 0;
  let changes = 0;
  let losses = 0;
  let lossChanges = 0;

  for (const [index, row] of candidate.entries()) {
    const before = baseline[index];

    if (!before) return incumbent;
    gains += row.win - before.win;
    changes += Math.abs(row.win - before.win);
    losses += row.loss - before.loss;
    lossChanges += Math.abs(row.loss - before.loss);
  }

  return gains > Math.sqrt(changes) * 1.65 ||
    (Math.abs(gains) <= CONFIRM * 0.02 &&
      losses < -Math.sqrt(lossChanges) * 1.65)
    ? { ...selected, estimate: rival }
    : incumbent;
};
