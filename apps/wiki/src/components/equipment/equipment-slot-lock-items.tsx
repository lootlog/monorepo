import {
  ContextMenuItem,
  ContextMenuSeparator,
} from "@lootlog/ui/components/context-menu";
import { useBuildSlotLocks } from "@/contexts/build-slot-lock-context";
import { t } from "@/i18n/messages";
import { buildSlotOf } from "@/lib/build-finder/build-pool";
import type { EquipmentSlotId } from "@lootlog/domain/equipment-slots";

type Props = {
  slotId: EquipmentSlotId;
};

export function EquipmentSlotLockItems({ slotId }: Props) {
  const locks = useBuildSlotLocks();
  const buildSlot = buildSlotOf(slotId);

  if (!locks || !buildSlot) return null;

  return (
    <>
      <ContextMenuItem
        disabled={locks.disabled}
        onClick={() => locks.toggle(buildSlot)}
      >
        {locks.locked.includes(buildSlot)
          ? t("buildFinder.slotLock.unlock")
          : t("buildFinder.slotLock.lock")}
      </ContextMenuItem>
      <ContextMenuItem
        disabled={locks.disabled}
        onClick={() => locks.setAll(true)}
      >
        {t("buildFinder.slotLock.lockAll")}
      </ContextMenuItem>
      {locks.locked.length > 0 ? (
        <ContextMenuItem
          disabled={locks.disabled}
          onClick={() => locks.setAll(false)}
        >
          {t("buildFinder.slotLock.unlockAll")}
        </ContextMenuItem>
      ) : null}
      <ContextMenuSeparator />
    </>
  );
}
