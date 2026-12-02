import type { GameEvent } from "@lootlog/margonem/game-events";
import { BATTLE_MASTERY_SLOTS } from "@lootlog/domain/battle-mastery";
import { Option, Schema } from "effect";
import { getCharacterIdentityKey } from "@/lib/character-identity-key";
import { useCharacterBuildStore } from "@/store/character-build.store";
import { useGameStore } from "@/store/game.store";

const MAX_SKILL_ID = 99_999;

const MAX_SKILL_RANK = 99;

const SkillList = Schema.Record(
  Schema.String,
  Schema.Struct({ lvl: Schema.Int }),
);

type SkillList = typeof SkillList.Type;

const BattleSkills = Schema.Struct({
  list: Schema.Array(Schema.Int),
  rpt: Schema.Number,
});

type BattleSkills = typeof BattleSkills.Type;

const decodeSkillList = Schema.decodeUnknownOption(SkillList);

const decodeBattleSkills = Schema.decodeUnknownOption(BattleSkills);

const isSkillId = (id: number) =>
  Number.isSafeInteger(id) && id > 0 && id <= MAX_SKILL_ID;

const isMasteryAction = (action: number) => action < 0 || isSkillId(action);

const learnedRanks = (skills: SkillList) =>
  Object.fromEntries(
    Object.entries(skills).flatMap(([id, { lvl }]) =>
      isSkillId(Number(id)) && lvl > 0 && lvl <= MAX_SKILL_RANK
        ? [[id, lvl] as const]
        : [],
    ),
  );

const battleMastery = ({ list, rpt }: BattleSkills) => ({
  actions: list.filter(isMasteryAction).slice(0, BATTLE_MASTERY_SLOTS),
  repeat: rpt === 1,
});

const getActiveCharacterKey = () => {
  const hero = useGameStore.getState().game?.hero;

  return hero?.accountId && hero.characterId
    ? getCharacterIdentityKey(hero.accountId, hero.characterId)
    : null;
};

export function applyCharacterBuild(
  event: GameEvent,
  observedAt: number,
): void {
  if (event.skill_list === undefined && event.battleskills === undefined)
    return;

  const characterKey = getActiveCharacterKey();

  if (!characterKey) return;
  const store = useCharacterBuildStore.getState();
  const skills = decodeSkillList(event.skill_list);
  const battleSkills = decodeBattleSkills(event.battleskills);

  if (Option.isSome(skills))
    store.captureSkills(characterKey, {
      ranks: learnedRanks(skills.value),
      capturedAt: observedAt,
    });

  if (Option.isSome(battleSkills))
    store.captureMastery(characterKey, {
      ...battleMastery(battleSkills.value),
      capturedAt: observedAt,
    });
}
