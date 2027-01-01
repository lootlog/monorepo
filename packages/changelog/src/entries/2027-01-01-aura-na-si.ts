import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2027-01-01",
  type: "fix",
  surfaces: ["game-client"],
  title: "Aura nie wyprzedza postaci na starym interfejsie",
  summary:
    "Przy płynnym chodzeniu aura przesuwa się razem z postacią, zamiast przeskakiwać o kratkę do przodu.",
  docs: "settings",
} satisfies ChangelogEntry;
