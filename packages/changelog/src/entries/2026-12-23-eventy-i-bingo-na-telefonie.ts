import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-23",
  type: "fix",
  surfaces: ["game-client"],
  title: "Eventy i Bingo działają na telefonie",
  summary:
    "W trybie mobilnym eventy otwierają się teraz z menu, a obok nich znajdziesz Clan Bingo. Długie wiadomości na czacie nie są już ucinane z prawej strony, a przycisk zapraszania na zbiórkę mieści się w wąskim oknie.",
  docs: "events",
} satisfies ChangelogEntry;
