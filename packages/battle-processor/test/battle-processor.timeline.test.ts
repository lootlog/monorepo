import { describe, expect, it } from "bun:test";
import {
  duel,
  duelist,
  findWarrior,
  processBattleWithStatisticsParity,
  unknownActions,
} from "./battle-processor.fixtures.js";

const singleCombat = (
  move: string,
  attacker = "Attacker",
  defender = "Defender",
) =>
  processBattleWithStatisticsParity(
    duel([move], {
      "1": duelist(1, attacker, 1),
      "2": duelist(2, defender, 2),
    }),
  );

describe("BattleProcessor", () => {
  describe("combat timeline analytics", () => {
    it("should build HP timeline and team HP snapshots for group PvP", () => {
      const result = processBattleWithStatisticsParity(
        duel(["1=100;3=80;+dmg=200;-dmg=200"], {
          "1": duelist(1, "Ally1", 1),
          "2": duelist(2, "Ally2", 1),
          "3": duelist(3, "Enemy1", 2),
          "4": duelist(4, "Enemy2", 2),
        }),
      );

      const firstTurn = result.battleTimeline[0];

      expect(result.type).toBe("2v2");
      expect(firstTurn?.hpByWarrior["3"]).toBe(80);
      expect(firstTurn?.teamHp["1"]).toBe(100);
      expect(firstTurn?.teamHp["2"]).toBe(90);
      expect(firstTurn?.deltas.damage).toBe(200);
    });

    it("should track auxiliary taken damage, absorb, magic absorb and target healing", () => {
      const result = singleCombat(
        "1=100;2=90;+dmgo=40;-dmgo=35;+absorb=20;-absorb=10;+absorbm=15;-absorbm=5;heal_target=30",
      );

      const attacker = findWarrior(result, "Attacker");
      const defender = findWarrior(result, "Defender");

      expect(attacker?.auxiliaryDamage).toBe(40);
      expect(attacker?.damageDealtAfterDefensive).toBe(35);
      expect(defender?.auxiliaryDamageTaken).toBe(35);
      expect(defender?.activeHealing).toBe(30);
      expect(result.battleTimeline[0]?.flags).toContain("absorb");
    });

    it("should expose control and defensive event flags", () => {
      const result = singleCombat(
        "1=100;2=100;-evade;-parry=10;-arrowblock=12;-pierceb=14;+stun;+freeze",
      );

      const defender = findWarrior(result, "Defender");

      const flags = result.battleTimeline[0]?.flags ?? [];

      expect(defender?.evasions).toBe(3);
      expect(defender?.blocks).toBe(0);
      expect(defender?.blockedDamage).toBe(0);
      expect(flags).toEqual(
        expect.arrayContaining([
          "evade",
          "parry",
          "arrowBlock",
          "pierceBlock",
          "stun",
          "freeze",
        ]),
      );
    });

    it("should expose counter without counting it as mitigation", () => {
      const result = singleCombat("1=100;2=90;+dmg=100;-dmg=100;-contra=75");
      const turn = result.battleTimeline[0];
      const defender = findWarrior(result, "Defender");

      const counterAction = turn?.actions.find(
        (action) => action.actionType === "-contra",
      );

      expect(defender?.counters).toBe(1);
      expect(defender?.blockedDamage).toBe(0);
      expect(turn?.deltas.damage).toBe(100);
      expect(turn?.deltas.mitigation).toBe(0);
      expect(turn?.flags).toContain("counter");
      expect(counterAction?.category).toBe("counter");
    });

    it("should split resource pressure into energy and mana pressure", () => {
      const result = singleCombat(
        "1=100;2=100;-endest=12,3;-manadest=7;stealmana=5",
      );

      const turn = result.battleTimeline[0];

      const energyDestroyAction = turn?.actions.find(
        (action) => action.actionType === "-endest",
      );

      expect(energyDestroyAction?.param).toBe("12,3");
      expect(findWarrior(result, "Attacker")).toMatchObject({
        destroyedEnergy: 0,
        destroyedMana: 0,
        regeneratedMana: 5,
      });
      expect(findWarrior(result, "Defender")).toMatchObject({
        destroyedEnergy: 12,
        destroyedMana: 12,
      });
    });

    it("should not count attack bonuses as separate timeline damage", () => {
      const result = singleCombat(
        "1=100;2=92;+dmg=300;+rage=80;+taken_dmg=45;-dmg=200",
      );

      const turn = result.battleTimeline[0];

      const rageAction = turn?.actions.find(
        (action) => action.actionType === "+rage",
      );

      const stigmaAction = turn?.actions.find(
        (action) => action.actionType === "+taken_dmg",
      );

      const attacker = findWarrior(result, "Attacker");

      expect(turn?.deltas.damage).toBe(200);
      expect(attacker?.rageDamageDealt).toBe(80);
      expect(attacker?.stigmaDamageDealt).toBe(45);
      expect(rageAction?.category).toBe("buff");
      expect(stigmaAction?.category).toBe("buff");
      expect(unknownActions(result)).toHaveLength(0);
    });

    it("should classify observed modifier metadata without timeline deltas", () => {
      const result = singleCombat(
        "1=100;2=100;-redacdmg_per=-30;+of_wound;+critsa_per=15",
      );

      const turn = result.battleTimeline[0];

      const reductionAction = turn?.actions.find(
        (action) => action.actionType === "-redacdmg_per",
      );

      const woundAction = turn?.actions.find(
        (action) => action.actionType === "+of_wound",
      );

      const critSpeedAction = turn?.actions.find(
        (action) => action.actionType === "+critsa_per",
      );

      expect(reductionAction?.category).toBe("debuff");
      expect(woundAction?.category).toBe("buff");
      expect(critSpeedAction?.category).toBe("buff");
      expect(turn?.deltas.damage).toBe(0);
      expect(unknownActions(result)).toHaveLength(0);
    });

    it("should take destroyed energy from the target, not the actor", () => {
      const result = singleCombat(
        "1=100;2=100;energyout=9;+endest=4;+manadest=6;en-regen=3",
        "Caster",
        "Target",
      );

      const turn = result.battleTimeline[0];

      expect(findWarrior(result, "Caster")).toMatchObject({
        destroyedEnergy: 0,
        destroyedMana: 0,
        regeneratedEnergy: 3,
      });
      expect(findWarrior(result, "Target")).toMatchObject({
        destroyedEnergy: 4,
        destroyedMana: 6,
      });
      expect(turn?.flags).toContain("resource");
      expect(unknownActions(result)).toHaveLength(0);
    });

    it("should expose flee and PH in timeline", () => {
      const result = singleCombat(
        "1=50;2=100;+ph=12;flee;loser=Runner;winner=Winner",
        "Runner",
        "Winner",
      );

      const runner = findWarrior(result, "Runner");
      const flags = result.battleTimeline[0]?.flags ?? [];

      expect(runner?.fled).toBe(true);
      expect(runner?.ph).toBe(-12);
      expect(result.outcome.hasFlee).toBe(true);
      expect(flags).toEqual(expect.arrayContaining(["flee", "ph"]));
    });
  });
});
