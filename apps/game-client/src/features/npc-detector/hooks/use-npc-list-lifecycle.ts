import type {
  GameNpcWithLocation,
  NpcDetectorState,
} from "@/store/npc-detector.store";
import { useEffect, useRef } from "react";

export const NPC_NOTIFICATION_COOLDOWN_MS = 5000;

const NPC_DETECTION_ANIMATION_DURATION_MS = 1050;

type UseNpcListLifecycleOptions = {
  activeDetectionAnimations: Record<number, number>;
  clearDetectionAnimations: NpcDetectorState["clearDetectionAnimations"];
  npcs: GameNpcWithLocation[];
  setNpcStates: NpcDetectorState["setNpcStates"];
};

type DetectionAnimationDeadline = {
  cycle: number;
  endsAt: number;
};

export const useNpcListLifecycle = ({
  activeDetectionAnimations,
  clearDetectionAnimations,
  npcs,
  setNpcStates,
}: UseNpcListLifecycleOptions) => {
  const detectionDeadlineByNpcIdRef = useRef(
    new Map<number, DetectionAnimationDeadline>(),
  );

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- timer that expires NPC cooldowns and detection animations at their deadlines
  useEffect(() => {
    const startedAt = Date.now();
    const deadlines = detectionDeadlineByNpcIdRef.current;

    for (const [npcIdText, cycle] of Object.entries(
      activeDetectionAnimations,
    )) {
      const npcId = Number(npcIdText);
      const currentDeadline = deadlines.get(npcId);

      if (currentDeadline?.cycle === cycle) continue;

      deadlines.set(npcId, {
        cycle,
        endsAt: startedAt + NPC_DETECTION_ANIMATION_DURATION_MS,
      });
    }

    for (const npcId of deadlines.keys()) {
      if (activeDetectionAnimations[npcId] === undefined)
        deadlines.delete(npcId);
    }

    let timeoutId: number | undefined;

    const scheduleExpiry = (delay: number) => {
      timeoutId = window.setTimeout(expireDue, delay);
    };

    const expireDue = () => {
      timeoutId = undefined;
      const now = Date.now();
      let nearestDeadline = Infinity;
      const cooldowns = [];

      for (const npc of npcs) {
        if (npc.notificationSentAt === null) continue;
        const deadline = npc.notificationSentAt + NPC_NOTIFICATION_COOLDOWN_MS;

        if (deadline <= now)
          cooldowns.push({ npcId: npc.id, npc: { notificationSentAt: null } });
        else if (deadline > now)
          nearestDeadline = Math.min(nearestDeadline, deadline);
      }

      const expired = [];

      for (const [npcId, deadline] of deadlines) {
        const { cycle, endsAt } = deadline;

        if (endsAt <= now) {
          expired.push({ npcId, cycle });
          deadlines.delete(npcId);
        } else nearestDeadline = Math.min(nearestDeadline, endsAt);
      }

      if (nearestDeadline !== Infinity) scheduleExpiry(nearestDeadline - now);

      if (cooldowns.length > 0) setNpcStates(cooldowns);

      if (expired.length > 0) clearDetectionAnimations(expired);
    };

    expireDue();

    return () => {
      if (timeoutId !== undefined) window.clearTimeout(timeoutId);
    };
  }, [activeDetectionAnimations, clearDetectionAnimations, npcs, setNpcStates]);
};
