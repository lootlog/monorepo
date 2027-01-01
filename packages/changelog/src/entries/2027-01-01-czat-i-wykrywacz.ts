import type { ChangelogEntry } from "../changelog.js";

export default {
  date: "2027-01-01",
  type: "improvement",
  surfaces: ["game-client"],
  title: "Na czacie widać zbite potwory, a w wykrywaczu – kto idzie",
  summary:
    "Po zapisaniu timera zgłoszenie na czacie dostaje znacznik „Zbity”. W wykrywaczu zobaczysz, kto idzie na potwora. Komendą /mute wyciszysz lub włączysz dźwięki powiadomień.",
  docs: "chat",
} satisfies ChangelogEntry;
