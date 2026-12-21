import type { CreateBattleInput } from "#src/battles/submission/create-battle";

type BattleEvent = CreateBattleInput["events"][number];

const normalizeBattleEvents = (
  events: CreateBattleInput["events"],
): CreateBattleInput["events"] => {
  const seenEventPayloads = new Set<string>();

  return events.filter((event) => {
    if (event.ev === undefined) return true;
    const eventPayload = JSON.stringify(event);

    if (seenEventPayloads.has(eventPayload)) return false;
    seenEventPayloads.add(eventPayload);

    return true;
  });
};

export const normalizeBattleSubmission = (
  data: CreateBattleInput,
): CreateBattleInput => ({
  ...data,
  events: normalizeBattleEvents(data.events),
});

export const createBattleSemanticFingerprint = ({
  data,
  userId,
}: {
  data: CreateBattleInput;
  userId: string;
}): string => {
  const warriors = new Map<
    string,
    NonNullable<BattleEvent["f"]["w"]>[string]
  >();

  let matchmakingState: BattleEvent["matchmaking_state"];
  let matchSummary: BattleEvent["match_summary"];
  const moves: string[] = [];

  for (const event of data.events) {
    matchmakingState = event.matchmaking_state ?? matchmakingState;
    matchSummary = event.match_summary ?? matchSummary;

    for (const move of event.f.m ?? []) moves.push(move);

    if (!event.f.w) continue;

    for (const [warriorId, warrior] of Object.entries(event.f.w)) {
      warriors.set(warriorId, warrior);
    }
  }

  const semanticBattle = {
    accountId: data.accountId,
    characterId: data.characterId,
    matchmaking: data.matchmaking,
    matchmakingState,
    matchSummary,
    moves,
    userId,
    warriors: [...warriors.entries()]
      .sort(([leftId], [rightId]) => leftId.localeCompare(rightId))
      .map(([id, warrior]) => ({ id, ...warrior })),
    world: data.world,
  };

  return new Bun.CryptoHasher("sha256")
    .update(JSON.stringify(semanticBattle))
    .digest("hex");
};
