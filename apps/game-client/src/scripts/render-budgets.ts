import type { RenderMetrics } from "./render-metrics";

type Budget = {
  commits: number;
  renders: number;
  components?: Readonly<Record<string, number>>;
};

const idle = { commits: 0, renders: 0 };

const local = { commits: 1, renders: 1, components: { AppContent: 0 } };

const budgets = {
  "hero-step": idle,
  "map-player-arrival": idle,
  "party-health-change": idle,
  "farm-mob-fight": idle,
  "timers-clock-tick": idle,
  "hero-runs-unrelated-timer": idle,
  "character-tooltip": local,
  "map-aura-arrival": local,
  "map-change": { ...local, renders: 2 },
  "chat-transcript-append": {
    commits: 1,
    renders: 52,
    components: { ChatTranscriptRow: 1 },
  },
  "notifications-present": {
    commits: 1,
    renders: 48,
    components: { SingleNotification: 1, Tooltip: 3 },
  },
  "online-players-accounts-delta": {
    commits: 1,
    renders: 26,
    components: { OnlinePlayersAccountListEntry: 1 },
  },
  "online-players-members-delta": {
    commits: 1,
    renders: 22,
    components: { OnlinePlayersListEntry: 1 },
  },
  "timers-update": {
    commits: 1,
    renders: 30,
    components: { SingleTimer: 1 },
  },
} satisfies Record<string, Budget>;

export function renderBudgetViolations(metrics: RenderMetrics): string[] {
  const violations: string[] = [];

  if (!Object.values(metrics).some((report) => report.renders > 0))
    violations.push("No React renders were recorded across the scenarios");

  for (const [scenario, limit] of Object.entries<Budget>(budgets)) {
    const report = metrics[scenario];

    if (!report) {
      violations.push(`${scenario}: missing report`);
      continue;
    }

    const check = (name: string, value: number, ceiling: number) => {
      if (value > ceiling)
        violations.push(`${scenario}: ${name} ${value} exceeds ${ceiling}`);
    };

    check("commits", report.commits, limit.commits);
    check("renders", report.renders, limit.renders);

    for (const [component, ceiling] of Object.entries(limit.components ?? {}))
      check(component, report.components[component] ?? 0, ceiling);
  }

  return violations;
}
