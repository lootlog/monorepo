import { LootSurface } from "@/components/common/legendary-loot/loot-surface";
import { hasLegendaryItem } from "@/components/common/legendary-loot/has-legendary-item";
import { upperFirst } from "es-toolkit";
import type { ComponentType, FC, ReactNode } from "react";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
} from "@lootlog/ui/components/dialog";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerTitle,
} from "@lootlog/ui/components/drawer";
import { Button } from "@lootlog/ui/components/button";
import { LootNpcs } from "@/features/guild/loots-list/components/loots-list/loot-npcs";
import { LootLikeButton } from "@/features/guild/loots-list/components/loots-list/loot-like-button";
import { LootDetailsRoster } from "@/features/guild/loots-list/components/loots-list/loot-details-roster";
import { LootCommentsSection } from "@/features/guild/loots-list/components/loots-list/loot-comments-section";
import { MetaItem } from "@/components/common/meta-item";
import { timestampToDate } from "@/utils/date/parse-timestamp-to-date";
import { LootDetailsActions } from "@/features/guild/loots-list/components/loots-list/loot-details-actions";
import { AlertCircle, Calendar, MapPin, Globe, X } from "lucide-react";
import { useSelectedLoot } from "@/hooks/use-selected-loot";
import { lootsSearchParams } from "@/hooks/use-loots-filters";
import { useLootFromCache } from "./use-loot-from-cache";
import { useGuildId } from "@/hooks/context/use-guild-id";
import { useIsMobile } from "@lootlog/ui/hooks/use-mobile";
import { useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import type { Loot } from "@/lib/loots/loot-types";
import { useLootPermissions } from "@/features/guild/loots-list/use-loot-permissions";
import { useFetchLootById } from "@lootlog/client/main";
import { EmptyState } from "@lootlog/ui/components/empty-state";
import { LoadingSlot } from "@/components/common/loading-slot";

type TitleComponent = ComponentType<{
  className?: string;
  children?: ReactNode;
}>;

const LoadingState: FC = () => (
  <div className="flex flex-1 items-center justify-center py-16">
    <LoadingSlot size="small" />
  </div>
);

const NotFoundState: FC = () => {
  const { t } = useTranslation();

  return (
    <EmptyState
      compact
      icon={AlertCircle}
      title={t("loots.details.notFound")}
      className="flex-1"
    />
  );
};

type LootDetailsContentProps = {
  loot: Loot;
  canArchive: boolean;
  canDraw: boolean;
  Title: TitleComponent;
  closeButton?: ReactNode;
  onDeleted: () => void;
  onShowPlayerLoots: (playerName: string) => void;
};

const LootDetailsContent: FC<LootDetailsContentProps> = ({
  loot,
  canArchive,
  canDraw,
  Title,
  closeButton,
  onDeleted,
  onShowPlayerLoots,
}) => {
  const { t } = useTranslation();
  const date = timestampToDate(loot.createdAt);
  const legendary = hasLegendaryItem(loot.items);

  return (
    <>
      <div className="max-h-[35dvh] shrink-0 overflow-y-auto border-b border-border">
        <LootSurface
          as="header"
          data-slot="loot-details-header"
          legendaryId={legendary ? loot.id : undefined}
          className="px-3 py-2.5 text-left sm:px-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <Title className="px-0 pt-0 text-base leading-tight">
                <LootNpcs npcs={loot.npcs} size="lg" />
              </Title>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <LootLikeButton loot={loot} appearance="button" />
              {canArchive && (
                <LootDetailsActions loot={loot} onDeleted={onDeleted} />
              )}
              {closeButton}
            </div>
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
            <MetaItem icon={Globe}>{upperFirst(loot.world)}</MetaItem>
            <MetaItem
              icon={MapPin}
              className="min-w-0 max-w-full whitespace-normal"
            >
              <span className="min-w-0 break-words">{loot.location}</span>
            </MetaItem>
            <MetaItem icon={Calendar}>
              {t("loots.details.obtainedAt", { date })}
            </MetaItem>
          </div>
        </LootSurface>
      </div>
      <div
        data-legendary={legendary || undefined}
        className="min-h-0 flex-auto scroll-pt-9 overflow-y-auto overscroll-contain group-data-[swipe-axis=y]/drawer-popup:min-h-24"
      >
        <LootDetailsRoster
          loot={loot}
          canDraw={canDraw}
          onShowPlayerLoots={onShowPlayerLoots}
        />
      </div>
      <LootCommentsSection
        lootId={loot.id}
        commentsCount={loot.commentsCount}
      />
    </>
  );
};

type LootDetailsDialogProps = {
  onShowPlayerLoots?: (playerName: string) => void;
};

export const LootDetailsDialog: FC<LootDetailsDialogProps> = ({
  onShowPlayerLoots,
}) => {
  const { t } = useTranslation();
  const { selectedLootId, closeLootDetails, isOpen } = useSelectedLoot();
  const cachedLoot = useLootFromCache(selectedLootId);
  const guildId = useGuildId();
  const { canArchive, canDraw } = useLootPermissions();
  const isMobile = useIsMobile();
  const navigate = useNavigate();

  const {
    data: fetchedLoot,
    isLoading,
    isError,
  } = useFetchLootById(
    { guildId: guildId ?? "", lootId: selectedLootId ?? 0 },
    {
      query: {
        enabled: isOpen && !cachedLoot && !!guildId && !!selectedLootId,
        staleTime: 60_000,
      },
    },
  );

  const loot = cachedLoot ?? fetchedLoot;

  const showPlayerLoots = (playerName: string) => {
    if (onShowPlayerLoots) {
      onShowPlayerLoots(playerName);
      closeLootDetails();

      return;
    }

    if (guildId) {
      void navigate({
        to: "/$guildId",
        params: { guildId },
        search: lootsSearchParams.write({ players: [playerName] }),
      });
    }
  };

  const renderContent = (Title: TitleComponent, closeButton?: ReactNode) => {
    if (loot) {
      return (
        <LootDetailsContent
          loot={loot}
          canArchive={canArchive}
          canDraw={canDraw}
          Title={Title}
          closeButton={closeButton}
          onDeleted={closeLootDetails}
          onShowPlayerLoots={showPlayerLoots}
        />
      );
    }

    const hiddenTitle = (
      <Title className="sr-only">{t("loots.details.title")}</Title>
    );

    if (isLoading || (!isError && !loot)) {
      return (
        <>
          {hiddenTitle}
          {closeButton && (
            <div className="flex justify-end p-3">{closeButton}</div>
          )}
          <LoadingState />
        </>
      );
    }

    return (
      <>
        {hiddenTitle}
        {closeButton && (
          <div className="flex justify-end p-3">{closeButton}</div>
        )}
        <NotFoundState />
      </>
    );
  };

  if (isMobile) {
    return (
      <Drawer
        resizable
        defaultSnapPoint={1}
        open={isOpen}
        onOpenChange={(open) => !open && closeLootDetails()}
      >
        <DrawerContent className="flex data-[swipe-direction=down]:max-h-[92dvh] data-[swipe-direction=down]:mt-0 flex-col overflow-hidden border-border bg-background p-0">
          {renderContent(
            DrawerTitle,
            <DrawerClose
              render={
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={t("common.close")}
                />
              }
            >
              <X className="size-4" />
            </DrawerClose>,
          )}
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && closeLootDetails()}>
      <DialogContent
        className="flex max-h-[min(85dvh,52rem)] flex-col overflow-hidden p-0 transition-[scale,filter] duration-200 ease-out data-nested-dialog-open:scale-[0.97] data-nested-dialog-open:brightness-50 motion-reduce:transition-none sm:max-w-3xl"
        aria-describedby={undefined}
        initialFocus={false}
        showCloseButton={false}
      >
        {renderContent(
          DialogTitle,
          <DialogClose
            render={
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={t("common.close")}
              />
            }
          >
            <X className="size-4" />
          </DialogClose>,
        )}
      </DialogContent>
    </Dialog>
  );
};
