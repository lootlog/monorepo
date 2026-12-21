import { RotateCcw } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useParams } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useResetRespawnWindow } from "@lootlog/client/main";
import { Button } from "@lootlog/ui/components/button";
import { ConfirmDialog } from "@lootlog/ui/components/confirm-dialog";
import { Input } from "@lootlog/ui/components/input";
import { toast } from "@lootlog/ui/lib/toast";
import { DETAIL_BAR_BUTTON } from "@/components/common/detail-bar-buttons";
import { invalidateRespawnQueries } from "../../hooks/mutations/invalidate-respawn-queries";

export function ResetWindow({ windowId }: { windowId: string }) {
  const { guildId, eventId, heroId } = useParams({ strict: false });
  const { t } = useTranslation();
  const [reason, setReason] = useState("");
  const queryClient = useQueryClient();
  const reset = useResetRespawnWindow();

  if (!guildId || !eventId || !heroId) return null;

  return (
    <ConfirmDialog
      trigger={
        <Button {...DETAIL_BAR_BUTTON}>
          <RotateCcw />
          {t("events.respawn.reset")}
        </Button>
      }
      title={t("events.respawn.reset")}
      description={
        <>
          <span>{t("events.respawn.resetDesc")}</span>
          <Input
            className="mt-3"
            disabled={reset.isPending}
            aria-label={t("events.respawn.reason")}
            placeholder={t("events.respawn.reason")}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            maxLength={300}
          />
        </>
      }
      confirmButtonLabel={t("events.respawn.reset")}
      cancelButtonLabel={t("common.cancel")}
      onOpenChange={(open) => {
        if (!open) setReason("");
      }}
      onConfirm={async () => {
        if (!reason.trim()) {
          toast.error(t("events.respawn.reason"));
          throw new Error("Missing reason");
        }

        try {
          await reset.mutateAsync({
            pathParams: { guildId, eventId, heroId },
            data: { windowId, reason: reason.trim() },
          });
          invalidateRespawnQueries(queryClient, guildId, eventId, heroId);
          toast.success(t("events.respawn.resetSuccess"));
        } catch (error) {
          toast.error(t("events.respawn.resetError"));
          throw error;
        }
      }}
    />
  );
}
