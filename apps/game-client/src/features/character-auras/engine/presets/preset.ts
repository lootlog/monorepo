import type {
  CharacterAuraId,
  PersonalCharacterAuraId,
} from "@lootlog/schema/character-aura";
import type { EmitterSpec } from "../particles";
import type { MapEffect } from "../sky";

type AuraFx =
  | "rays"
  | "lightning"
  | "orbits"
  | "moon"
  | "heartbeat"
  | "prism"
  | "frost-shards"
  | "flicker-tongues"
  | "dust-swirl"
  | "skulls"
  | "glyph-orbit"
  | "footprints"
  | "raincloud"
  | "haki"
  | "halo"
  | "dragon"
  | "nightbloom"
  | "shadowcat"
  | "koi"
  | "fire-dragon"
  | "crown"
  | "galaxy";

export type BurstKind =
  | "descend"
  | "eruption"
  | "freeze"
  | "implode"
  | "strike"
  | "spores"
  | "bloodrain"
  | "comet"
  | "sweep"
  | "bloom"
  | "whirl"
  | "sandspout"
  | "souls"
  | "splash"
  | "ascend"
  | "conqueror"
  | "roar"
  | "supernova"
  | "kit";

type GroundStyle =
  | "disc"
  | "ring"
  | "vortex"
  | "frost"
  | "rainbow"
  | "mist"
  | "runes"
  | "ripples"
  | "circle"
  | "dust"
  | "cracks"
  | "halo";

export type TipDeco =
  | "holy-corners"
  | "embers"
  | "icicles"
  | "tendrils"
  | "bolt-corners"
  | "drips"
  | "blood-drips"
  | "constellation"
  | "prism-corners"
  | "vines"
  | "blossoms"
  | "sand"
  | "skull-corners"
  | "waves"
  | "nightbloom"
  | "shadowcat"
  | "koi"
  | "kyubi"
  | "bladecourt"
  | "leviathan"
  | "sigils"
  | "cracks"
  | "clouds"
  | "halo"
  | "crown"
  | "hearts"
  | "cosmos";

export interface AuraPreset {
  id: CharacterAuraId;
  particles: readonly string[];
  rim: string;
  haze: string;
  near: number;
  far: number;
  darkHaze?: boolean;
  inner: number;
  pulse: (time: number) => number;
  ground?: { style: GroundStyle; color: string; alpha: number };
  emitters: readonly EmitterSpec[];
  fx: readonly AuraFx[];
  burst: BurstKind | null;
  cycle?: number;
  tip: TipDeco;
  wind?: number;
  tipEmitters?: readonly EmitterSpec[];
  nick: readonly [string, string, string];
  tones: readonly [string, string, string];
  lite?: boolean;
  bare?: boolean;
  herald?: boolean;
  sky?: MapEffect;
  kit?: PersonalCharacterAuraId;
}

export const breathe = (period: number, depth: number) => (t: number) =>
  1 + Math.sin((t / period) * Math.PI * 2) * depth;
