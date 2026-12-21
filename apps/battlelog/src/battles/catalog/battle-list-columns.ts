export const battleListColumns = {
  id: true,
  createdAt: true,
  public: true,
  characterId: true,
  world: true,
  type: true,
  winner: true,
  winningTeam: true,
  hasFlee: true,
  unfinished: true,
  matchmaking: true,
} as const;

export const battleListWarriorColumns = {
  originalId: true,
  name: true,
  lvl: true,
  prof: true,
  icon: true,
  team: true,
  ph: true,
  fireDamage: true,
  frostDamage: true,
  lightningDamage: true,
  poisonDamageTaken: true,
  woundDamageTaken: true,
} as const;
