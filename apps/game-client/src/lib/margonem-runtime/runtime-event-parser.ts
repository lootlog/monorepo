import { type GamePacket, isGamePacket } from "./decode-game-event";
import type {
  GameEvent,
  OtherCreate,
  OtherDelete,
  OtherEntry,
} from "@lootlog/margonem/game-events";
import type { RuntimeFact } from "./runtime.types";

export const NO_FACTS: readonly RuntimeFact[] = Object.freeze([]);

export function parseRuntimeFacts(event: GameEvent): readonly RuntimeFact[] {
  const facts: RuntimeFact[] = [];
  countRuntimeFacts(event, (kind) =>
    facts.push(Object.freeze({ event, kind })),
  );

  return facts.length ? Object.freeze(facts) : NO_FACTS;
}

export function countRuntimeFacts(
  event: GamePacket,
  visit?: (kind: RuntimeFact["kind"]) => void,
): number {
  let count = 0;

  const add = (kind: RuntimeFact["kind"], present: boolean) => {
    if (!present) return;
    count += 1;
    visit?.(kind);
  };

  add("reload", event.t === "reload");
  add("chat", event.chat !== undefined);
  add("dialog", event.d !== undefined);
  add(
    "battle",
    event.f !== undefined ||
      event.match_summary !== undefined ||
      event.matchmaking_state !== undefined,
  );
  add(
    "map",
    event.town !== undefined ||
      event.gw2 !== undefined ||
      event.handheld_minimap !== undefined,
  );
  add("npc-upsert", event.npcs !== undefined);
  add("loot", event.item !== undefined && event.loot !== undefined);
  add("npc-delete", event.npcs_del !== undefined);
  add("other", event.other !== undefined);
  add(
    "afk",
    isGamePacket(event.h) &&
      (event.h.stasis !== undefined || event.h.lvl !== undefined),
  );
  add(
    "friends",
    event.friends !== undefined || event.friends_max !== undefined,
  );
  add("party", event.party !== undefined);

  return count;
}

export function createsOther(entry: OtherEntry): entry is OtherCreate {
  return "action" in entry && entry.action === "CREATE";
}

export function deletesOther(entry: OtherEntry): entry is OtherDelete {
  return (
    ("action" in entry && entry.action === "REMOVE") ||
    ("del" in entry && Boolean(entry.del))
  );
}
