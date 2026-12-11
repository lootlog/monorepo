import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2026-12-11",
  type: "improvement",
  surfaces: ["game-client"],
  title: "Pole pisania na czacie można schować",
  summary:
    "Ikona ołówka w nagłówku czatu chowa pole pisania, jeśli piszesz tylko przez szybki czat. Wybór jest zapamiętany, a odpowiedź na wiadomość znów je pokazuje.",
  docs: "chat",
} satisfies ChangelogEntry;
