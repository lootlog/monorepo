import type { PersonalCharacterAuraId } from "@lootlog/schema/character-aura";
import { bladecourt } from "./bladecourt";
import { fortyfour } from "./fortyfour";
import { joker } from "./joker";
import type { AuraKit } from "./kit";
import { kitsune } from "./kitsune";
import { leviathan } from "./leviathan";
import { nightowl } from "./nightowl";
import { ninepins } from "./ninepins";
import { skyborne } from "./skyborne";
import { sunder } from "./sunder";
import { thirteenth } from "./thirteenth";
import { threefaces } from "./threefaces";
import { tulipwind } from "./tulipwind";
import { twineyes } from "./twineyes";

export const KITS: Record<PersonalCharacterAuraId, AuraKit> = {
  skyborne,
  joker,
  nightowl,
  sunder,
  fortyfour,
  thirteenth,
  ninepins,
  threefaces,
  tulipwind,
  twineyes,
  kitsune,
  bladecourt,
  leviathan,
};
