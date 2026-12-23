import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-23",
  type: "improvement",
  surfaces: ["web", "game-client", "discord"],
  title: "Eventy mówią językiem gracza",
  summary:
    "Odliczanie pokazuje wprost, ile zostało do min i do max respu. Gdy nie możesz zapisać się na mapę, od razu wiesz dlaczego: zapisy jeszcze nie ruszyły, na mapie jest komplet albo minął max resp. W grze przed min respem lista nie oznacza już zapisanych graczy jako nieobecnych na obstawie.",
  docs: "events",
} satisfies ChangelogEntry;
