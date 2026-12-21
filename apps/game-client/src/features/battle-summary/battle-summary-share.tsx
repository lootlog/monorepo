import {
  type BattleResponseDto,
  updateBattle,
  getGetBattleQueryKey,
} from "@lootlog/client/battlelog";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useState } from "react";
import { LOOTLOG_APP_URL } from "@/config/app";
import { Button } from "@/components/ui/button";

export function BattleSummaryShare({
  battleId,
  isPublic,
}: {
  battleId: string;
  isPublic: boolean;
}) {
  const { t } = useTranslation("battleSummary");
  const client = useQueryClient();

  const [status, setStatus] = useState<
    "idle" | "pending" | "failed" | "copied" | "copyFailed"
  >("idle");

  const url = `${LOOTLOG_APP_URL}/battles/${encodeURIComponent(battleId)}`;

  async function changeVisibility(publish: boolean) {
    if (status === "pending") return;
    setStatus("pending");

    if (!publish || !isPublic) {
      try {
        const visibility = await updateBattle(
          { battleId },
          { public: publish },
        );

        client.setQueryData<BattleResponseDto>(
          getGetBattleQueryKey({ battleId }),
          (battle) => battle && { ...battle, public: visibility.public },
        );
      } catch {
        setStatus("failed");

        return;
      }
    }

    if (!publish) {
      setStatus("idle");

      return;
    }

    try {
      await navigator.clipboard.writeText(url);
      setStatus("copied");
    } catch {
      setStatus("copyFailed");
    }
  }

  return (
    <div className="ll:flex ll:flex-wrap ll:items-center ll:gap-1">
      <Button
        size="xs"
        variant="secondary"
        disabled={status === "pending"}
        onClick={() => void changeVisibility(true)}
      >
        {t(isPublic ? "copy" : "share")}
      </Button>
      {isPublic && (
        <Button
          size="xs"
          variant="quiet"
          disabled={status === "pending"}
          onClick={() => void changeVisibility(false)}
        >
          {t("hide")}
        </Button>
      )}
      {status !== "idle" && status !== "pending" && (
        <span role="status">{t(status)}</span>
      )}
      {status === "copyFailed" && (
        <input
          readOnly
          aria-label={t("copy")}
          value={url}
          onFocus={(event) => event.target.select()}
          className="ll:w-full"
        />
      )}
    </div>
  );
}
