import { getLootDistributionMessage } from "@/hooks/game-events/helpers/chat.helpers";
import { useLootStore } from "@/store/game-store/loot.store";
import { updateLoot } from "@/api/loot.api";
import type { GameEvent } from "@lootlog/margonem/game-events";

export class ChatEventProcessor {
  async handle(event: GameEvent): Promise<void> {
    if (!event.chat) return;

    const lootDistributionMessage = getLootDistributionMessage(event);

    if (!lootDistributionMessage) return;

    await this.handleUpdateLoot(lootDistributionMessage);
  }

  private async handleUpdateLoot(message: string): Promise<void> {
    const { lastLootId, pendingLoot } = useLootStore.getState();
    const lootId = lastLootId ?? (await pendingLoot);

    if (!lootId) return;

    try {
      const confirmedShare = await updateLoot({ msg: message, id: lootId });

      if (Object.keys(confirmedShare).length === 0) return;

      if (useLootStore.getState().lastLootId === lootId) {
        useLootStore.getState().setLastLootId(null);
      }
    } catch (error) {
      console.warn("[ChatEventProcessor] Failed to update loot:", error);
    }
  }
}
