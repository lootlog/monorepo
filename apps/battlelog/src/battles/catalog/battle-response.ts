import { DateTimeString } from "#src/battles/battle-response-types";
import { Schema } from "effect";

const BattleWarriorResponseSchema = Schema.Struct({
  originalId: Schema.String,
  name: Schema.String,
  lvl: Schema.Finite,
  prof: Schema.String,
  icon: Schema.String,
  team: Schema.Finite,
  turns: Schema.Finite,
  turnsLost: Schema.Finite,
  steps: Schema.Finite,
  normalAttacks: Schema.Finite,
  attacks: Schema.Finite,
  attacksReceived: Schema.Finite,
  spellsUsed: Schema.Finite,
  spellsUsedMap: Schema.Record(Schema.String, Schema.Finite),
  isDead: Schema.Boolean,
  surrendered: Schema.Boolean,
  fled: Schema.Boolean,
  maxHp: Schema.Finite,
  damageDealt: Schema.Finite,
  distanceDamage: Schema.Finite,
  meleeDamage: Schema.Finite,
  auxiliaryDamage: Schema.Finite,
  fireDamage: Schema.Finite,
  frostDamage: Schema.Finite,
  lightningDamage: Schema.Finite,
  thirdAttDamage: Schema.Finite,
  damageDealtAfterDefensive: Schema.Finite,
  damageDealtAfterDefensivePercentage: Schema.Finite,
  damageTaken: Schema.Finite,
  distanceDamageTaken: Schema.Finite,
  meleeDamageTaken: Schema.Finite,
  auxiliaryDamageTaken: Schema.Finite,
  fireDamageTaken: Schema.Finite,
  frostDamageTaken: Schema.Finite,
  lightningDamageTaken: Schema.Finite,
  thirdAttDamageTaken: Schema.Finite,
  flatDamageTaken: Schema.Finite,
  rageDamageDealt: Schema.Finite,
  trueDamageDealt: Schema.Finite,
  trueDamageTaken: Schema.Finite,
  periodicDamageDealt: Schema.Finite,
  stigmaDamageDealt: Schema.Finite,
  stigmaDamageTaken: Schema.Finite,
  passiveHealing: Schema.Finite,
  activeHealing: Schema.Finite,
  estimatedGroupHealing: Schema.Finite,
  armorPierces: Schema.Finite,
  criticalHits: Schema.Finite,
  reducedArmor: Schema.Finite,
  reducedPoisonResistance: Schema.Finite,
  magicResistanceDestroyed: Schema.Finite,
  evasions: Schema.Finite,
  attacksEvaded: Schema.Finite,
  counters: Schema.Finite,
  fastArrows: Schema.Finite,
  blocks: Schema.Finite,
  attacksBlocked: Schema.Finite,
  blockedDamage: Schema.Finite,
  woundDamageTaken: Schema.Finite,
  poisonDamageTaken: Schema.Finite,
  injureDamageTaken: Schema.Finite,
  injures: Schema.Finite,
  critWoundDamageTaken: Schema.Finite,
  firePassiveDamageTaken: Schema.Finite,
  lightningPassiveDamageTaken: Schema.Finite,
  destroyedEnergy: Schema.Finite,
  destroyedMana: Schema.Finite,
  regeneratedEnergy: Schema.Finite,
  regeneratedMana: Schema.Finite,
  reflectedDamage: Schema.Finite,
  reflectedDamageTaken: Schema.Finite,
  legbons: Schema.Finite,
  legbonCurse: Schema.Finite,
  legbonCleanse: Schema.Finite,
  legbonLastheal: Schema.Finite,
  legbonLasthealValue: Schema.Finite,
  legbonGlare: Schema.Finite,
  legbonHolytouch: Schema.Finite,
  legbonHolytouchValue: Schema.Finite,
  legbonCritredValue: Schema.Finite,
  legbonFacadeValue: Schema.Finite,
  legbonPunctureValue: Schema.Finite,
  legbonVerycrit: Schema.Finite,
  legbonAnguish: Schema.Finite,
  legbonAnguishDamageTaken: Schema.Finite,
  ph: Schema.Finite,
});

const BattleResponseSchema = Schema.Struct({
  id: Schema.String,
  createdAt: DateTimeString,
  public: Schema.Boolean,
  characterId: Schema.String,
  world: Schema.String,
  duration: Schema.Finite,
  type: Schema.String,
  winner: Schema.String,
  winningTeam: Schema.Finite,
  hasFlee: Schema.Boolean,
  unfinished: Schema.Boolean,
  matchmaking: Schema.Boolean,
  warriors: Schema.Array(BattleWarriorResponseSchema),
});

const ParsedBattleActionResponseSchema = Schema.Struct({
  actionType: Schema.String,
  param: Schema.String,
});

const ParsedBattleMoveResponseSchema = Schema.Struct({
  attackerId: Schema.NullOr(Schema.String),
  defenderId: Schema.NullOr(Schema.String),
  attackerHpPercentage: Schema.NullOr(Schema.Finite),
  defenderHpPercentage: Schema.NullOr(Schema.Finite),
  actions: Schema.Array(ParsedBattleActionResponseSchema),
});

const BattleRawPayloadResponseSchema = Schema.Struct({
  characterId: Schema.String,
  battleground: Schema.optionalKey(Schema.String),
  events: Schema.Array(ParsedBattleMoveResponseSchema),
});

const BattleRawResponseSchema = Schema.Struct({
  battleId: Schema.String,
  rawData: BattleRawPayloadResponseSchema,
});

const BattleTimelineActionResponseSchema = Schema.Struct({
  actionType: Schema.String,
  param: Schema.String,
  category: Schema.String,
  actorId: Schema.NullOr(Schema.String),
  targetId: Schema.NullOr(Schema.String),
});

const BattleTimelineTurnResponseSchema = Schema.Struct({
  turn: Schema.Finite,
  attackerId: Schema.NullOr(Schema.String),
  defenderId: Schema.NullOr(Schema.String),
  hpByWarrior: Schema.Record(Schema.String, Schema.Finite),
  teamHp: Schema.Record(Schema.String, Schema.Finite),
  deltas: Schema.Struct({
    damage: Schema.Finite,
    healing: Schema.Finite,
    mitigation: Schema.Finite,
  }),
  actions: Schema.Array(BattleTimelineActionResponseSchema),
  flags: Schema.Array(Schema.String),
});

const BattleTimelineResponseSchema = Schema.Struct({
  battleId: Schema.String,
  timeline: Schema.Array(BattleTimelineTurnResponseSchema),
});

export const BattleResponseSchemas = {
  battle: BattleResponseSchema,
  warrior: BattleWarriorResponseSchema,
  raw: BattleRawResponseSchema,
  timeline: BattleTimelineResponseSchema,
} as const;
