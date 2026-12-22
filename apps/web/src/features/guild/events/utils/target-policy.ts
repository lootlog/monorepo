import type { EventHeroNpc } from "@/lib/api/event-types";

export const targetOptions = {
  npcType: ["EVENT_HERO", "HERO", "TITAN", "ELITE2"],
  guardMode: ["ASSIGNED", "ACTIVE_ASSIGNED", "AUTOMATIC"],
  firstSpawnEligibility: ["ASSIGNED", "ON_MAP", "ONLINE_ON_WORLD"],
  expiryPolicy: ["HOLD", "RESTART", "REVIEW"],
  settlementPolicy: ["BOTH", "KILL", "EFFORT"],
  rollover: ["CLEAR", "KEEP", "CONFIRM"],
} as const;

export type TargetPolicy = {
  [K in keyof typeof targetOptions]: (typeof targetOptions)[K][number];
} & {
  minCharacterLevel: string;
  maxCharacterLevel: string;
  patrolFreshMinutes: string;
  lateToleranceMinutes: string;
  pointsMultiplier: string;
  firstSpawnPoints: string;
};

const inputValue = (number: number | null | undefined) => String(number ?? "");

export function getTargetPolicy(hero?: EventHeroNpc | null): TargetPolicy {
  return {
    ...policyChoices(hero),
    minCharacterLevel: inputValue(hero?.minCharacterLevel),
    maxCharacterLevel: inputValue(hero?.maxCharacterLevel),
    patrolFreshMinutes: String(hero?.patrolFreshMinutes ?? 10),
    lateToleranceMinutes: String(
      hero?.lateToleranceMinutes ?? (hero ? "" : "60"),
    ),
    pointsMultiplier: String(hero?.pointsMultiplier ?? 1),
    firstSpawnPoints: String(hero?.firstSpawnPoints ?? (hero ? "" : "1")),
  };
}

const optionalNumber = (value: string) => (value === "" ? null : Number(value));

export function toTargetRequest(policy: TargetPolicy, canScore: boolean) {
  const {
    npcType,
    guardMode,
    rollover,
    minCharacterLevel,
    maxCharacterLevel,
    lateToleranceMinutes,
    pointsMultiplier,
    firstSpawnPoints,
  } = policy;

  return {
    npcType,
    guardMode,
    rollover,
    expiryPolicy: policy.expiryPolicy,
    settlementPolicy: policy.settlementPolicy,
    minCharacterLevel: optionalNumber(minCharacterLevel),
    maxCharacterLevel: optionalNumber(maxCharacterLevel),
    patrolFreshMinutes: Number(policy.patrolFreshMinutes || 10),
    lateToleranceMinutes: optionalNumber(lateToleranceMinutes),
    ...(canScore && {
      firstSpawnEligibility:
        guardMode === "AUTOMATIC"
          ? ("ON_MAP" as const)
          : policy.firstSpawnEligibility,
      pointsMultiplier: Number(pointsMultiplier),
      firstSpawnPoints: optionalNumber(firstSpawnPoints),
    }),
  };
}

function policyChoices(hero?: EventHeroNpc | null) {
  return {
    npcType: hero?.npcType ?? "EVENT_HERO",
    guardMode: hero?.guardMode ?? "ASSIGNED",
    firstSpawnEligibility: hero?.firstSpawnEligibility ?? "ASSIGNED",
    expiryPolicy: hero?.expiryPolicy ?? "HOLD",
    settlementPolicy: hero?.settlementPolicy ?? "BOTH",
    rollover: hero?.rollover ?? "CLEAR",
  };
}
