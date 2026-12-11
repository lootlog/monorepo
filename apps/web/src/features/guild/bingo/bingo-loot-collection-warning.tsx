import { findBingoLootCollectionGaps } from "@lootlog/domain/bingo";
import {
  getBingoControllerGetBoardQueryKey,
  invalidateLootlogConfigControllerGetLootlogConfig,
  useLootlogConfigControllerUpdateNpc,
  type BingoBoardDetailResponseDtoLootCollectionItem,
  type BingoBoardDetailResponseDtoTilesItemCondition,
} from "@lootlog/client/main";
import { Capability } from "@lootlog/schema/permissions";
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@lootlog/ui/components/alert";
import { Button } from "@lootlog/ui/components/button";
import { toast } from "@lootlog/ui/lib/toast";
import { useQueryClient } from "@tanstack/react-query";
import { TriangleAlert } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useGuildPermissions } from "@/hooks/api/use-guild-permissions";

type BingoLootCollectionWarningProps = {
  readonly guildId: string;
  readonly boardId: string;
  readonly condition: BingoBoardDetailResponseDtoTilesItemCondition;
  readonly lootCollection: ReadonlyArray<BingoBoardDetailResponseDtoLootCollectionItem>;
};

export const BingoLootCollectionWarning = ({
  guildId,
  boardId,
  condition,
  lootCollection,
}: BingoLootCollectionWarningProps) => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { data: accessPolicy } = useGuildPermissions();
  const updateNpc = useLootlogConfigControllerUpdateNpc();

  if (condition.kind !== "LOOT") return null;

  const gaps = findBingoLootCollectionGaps(condition, { npcs: lootCollection });

  if (gaps.length === 0) return null;

  const updates = gaps.flatMap((gap) => {
    const npcConfig = lootCollection.find(
      (entry) => entry.npcType === gap.npcType,
    );

    return npcConfig
      ? [
          {
            npcId: npcConfig.npcConfigId,
            allowedRarities: [
              ...new Set([...npcConfig.allowedRarities, ...gap.rarities]),
            ],
          },
        ]
      : [];
  });

  const canEnable =
    (accessPolicy?.allows(Capability.ADMIN) ?? false) &&
    updates.length === gaps.length;

  const handleEnable = async () => {
    try {
      await Promise.all(
        updates.map(({ npcId, allowedRarities }) =>
          updateNpc.mutateAsync({
            pathParams: { guildId, npcId },
            data: { allowedRarities },
          }),
        ),
      );
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: getBingoControllerGetBoardQueryKey({ guildId, boardId }),
        }),
        invalidateLootlogConfigControllerGetLootlogConfig(queryClient, {
          guildId,
        }),
      ]);
      toast.success(t("bingo.lootCollection.enableSuccess"));
    } catch {
      toast.error(t("bingo.lootCollection.enableError"));
    }
  };

  return (
    <Alert variant="timer">
      <TriangleAlert />
      <AlertTitle>{t("bingo.lootCollection.title")}</AlertTitle>
      <AlertDescription className="space-y-2">
        <ul className="list-inside list-disc">
          {gaps.map((gap) => (
            <li key={gap.npcType}>
              {t("bingo.lootCollection.gap", {
                npcType: t(`npcType.${gap.npcType}`),
                rarities: gap.rarities
                  .map((rarity) => t(`itemRarity.${rarity}`))
                  .join(", "),
              })}
            </li>
          ))}
        </ul>
        <p>{t("bingo.lootCollection.explanation")}</p>
        {canEnable ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            loading={updateNpc.isPending}
            onClick={handleEnable}
          >
            {t("bingo.lootCollection.enable")}
          </Button>
        ) : (
          <p>{t("bingo.lootCollection.askAdmin")}</p>
        )}
      </AlertDescription>
    </Alert>
  );
};
