import type {
  GameEvent,
  OtherCreate,
  OtherDelete,
  OtherEntry,
} from "@lootlog/margonem/game-events";
import type { RuntimeFact } from "./runtime.types";

export function parseRuntimeFacts(event: GameEvent): readonly RuntimeFact[] {
  const facts: RuntimeFact[] = [];

  const add = (kind: RuntimeFact["kind"], present: boolean) => {
    if (present) facts.push(Object.freeze({ event, kind }));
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
  add("map", event.town !== undefined);
  add("npc-upsert", event.npcs !== undefined);
  add("loot", event.item !== undefined && event.loot !== undefined);
  add("npc-delete", event.npcs_del !== undefined);
  add("other", event.other !== undefined);
  add("afk", event.h?.stasis !== undefined);
  add(
    "friends",
    event.friends !== undefined || event.friends_max !== undefined,
  );
  add("party", event.party !== undefined);

  return Object.freeze(facts);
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
