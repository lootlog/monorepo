import type { PersonalCharacterAuraId } from "@lootlog/schema/character-aura";
import type { EmitterSpec } from "../particles";
import { breathe, type AuraPreset } from "./preset";

const KIT_EMITTERS: readonly EmitterSpec[] = [
  {
    kind: "mote",
    rate: 6,
    from: "edge",
    life: [1, 1.8],
    speed: [4, 10],
    spread: 6.28,
    outward: 0.6,
    drag: 0.3,
    size: [0.6, 1.2],
    colors: 3,
    front: 0.5,
  },
  {
    kind: "glint",
    rate: 1.2,
    from: "body",
    life: [0.5, 0.9],
    speed: [0, 2],
    size: [3, 5],
    colors: 2,
    front: 0.7,
  },
];

const LOCAL_EFFECTS = { emitters: [], tipEmitters: KIT_EMITTERS };

function kitAura(
  id: PersonalCharacterAuraId,
  look: Pick<AuraPreset, "particles" | "tones" | "tip"> & Partial<AuraPreset>,
): AuraPreset {
  const [light, mid, dark] = look.tones;

  return {
    id,
    kit: id,
    rim: light,
    haze: mid,
    near: 0.85,
    far: 0.5,
    inner: 0.06,
    pulse: breathe(3.6, 0.1),
    emitters: KIT_EMITTERS,
    fx: [],
    burst: "kit",
    nick: [light, mid, dark],
    ...look,
  };
}

export const PERSONAL_AURAS = {
  kyubi: kitAura("kyubi", {
    ...LOCAL_EFFECTS,
    particles: ["#fff4c9", "#ffac3a", "#ff354e"],
    tones: ["#ffdeb0", "#ff6335", "#8d1038"],
    tip: "kyubi",
    cycle: 4,
  }),
  bladecourt: kitAura("bladecourt", {
    ...LOCAL_EFFECTS,
    particles: ["#f3ffff", "#94bfff", "#bf68ff"],
    tones: ["#ddeaff", "#946aff", "#371489"],
    tip: "bladecourt",
    cycle: 6,
  }),
  leviathan: kitAura("leviathan", {
    ...LOCAL_EFFECTS,
    particles: ["#fcffda", "#64ffdd", "#08bda9"],
    tones: ["#b2ffe5", "#17d6bc", "#095479"],
    tip: "leviathan",
    cycle: 5,
  }),
} satisfies Record<PersonalCharacterAuraId, AuraPreset>;
