import { formatLevel } from "@lootlog/domain/profession";
import { upperFirst } from "es-toolkit";
import * as Schema from "effect/Schema";
import { createLinkPreview } from "./link-preview";

const publicBattlePathPattern = /^\/battles\/([^/]+)\/?$/u;

const maxNamedWarriorsPerTeam = 3;

const PreviewBattle = Schema.Struct({
  type: Schema.String,
  world: Schema.String,
  winner: Schema.String,
  hasFlee: Schema.Boolean,
  unfinished: Schema.Boolean,
  warriors: Schema.Array(
    Schema.Struct({
      name: Schema.String,
      lvl: Schema.Finite,
      prof: Schema.String,
      team: Schema.Finite,
    }),
  ),
});

type PreviewBattle = typeof PreviewBattle.Type;

export function getPreviewBattleId(requestUrl: URL): string | null {
  const battleId = publicBattlePathPattern.exec(requestUrl.pathname)?.[1];

  if (!battleId) return null;

  try {
    return decodeURIComponent(battleId);
  } catch {
    return null;
  }
}

function formatTeam(warriors: PreviewBattle["warriors"]): string {
  const named = warriors
    .slice(0, maxNamedWarriorsPerTeam)
    .map(
      (warrior) =>
        `${warrior.name} (${formatLevel(warrior.lvl, warrior.prof)})`,
    )
    .join(", ");

  const hidden = warriors.length - maxNamedWarriorsPerTeam;

  return hidden > 0 ? `${named} +${hidden}` : named;
}

function formatTitle(battle: PreviewBattle): string {
  const teams = Object.groupBy(battle.warriors, (warrior) => warrior.team);

  return [teams[1], teams[2]]
    .flatMap((team) => (team ? [formatTeam(team)] : []))
    .join(" vs ");
}

function formatOutcome(battle: PreviewBattle): string {
  if (!battle.unfinished && battle.winner !== "?") {
    return `Zwycięzca: ${battle.winner}`;
  }

  return battle.hasFlee ? "Walka zakończona ucieczką" : "Remis";
}

export function createBattleLinkPreview(
  battleId: string,
  requestUrl: URL,
  battlelogOrigin: string,
  upstreamFetch: (request: Request) => Promise<Response>,
): Promise<Response | null> {
  return createLinkPreview({
    sourceUrl: new URL(
      `/battles/public/${encodeURIComponent(battleId)}`,
      battlelogOrigin,
    ),
    source: PreviewBattle,
    describe: (battle, pageUrl) => ({
      title: formatTitle(battle),
      description: `${formatOutcome(battle)} · ${upperFirst(battle.world)} · ${battle.type}`,
      image: new URL("/brand/lootlog-social.png", pageUrl),
    }),
    requestUrl,
    upstreamFetch,
  });
}
