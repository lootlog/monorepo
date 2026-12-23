import { ResetWindow } from "./components/dialogs/reset-window";
import { DetailBar } from "@/components/common/detail-bar";
import {
  DETAIL_BAR_BUTTON,
  DETAIL_BAR_CREATE_BUTTON,
} from "@/components/common/detail-bar-buttons";
import { formatLevel } from "@lootlog/domain/profession";
import { Button } from "@lootlog/ui/components/button";
import { HeroAvatar } from "./components/shared/hero-avatar";
import { HeroTimerCountdown } from "./components/heroes/hero-timer-countdown";
import type { useHeroDetail } from "./use-hero-detail";

type Props = Pick<
  Extract<ReturnType<typeof useHeroDetail>, { status: "ready" }>,
  | "hero"
  | "heroProf"
  | "heroTimer"
  | "windowStatus"
  | "settleWindows"
  | "manageWindows"
  | "respawnAction"
  | "handleRespawnActionClick"
  | "RespawnActionIcon"
>;

export const HeroDetailHeader = ({
  hero,
  heroProf,
  heroTimer,
  windowStatus,
  settleWindows,
  manageWindows,
  respawnAction,
  handleRespawnActionClick,
  RespawnActionIcon,
}: Props) => {
  const canOperateWindow = heroTimer?.windowId
    ? settleWindows && windowStatus !== "WAITING"
    : manageWindows;

  return (
    <>
      <h1 className="sr-only">{hero.npcName}</h1>
      <DetailBar
        meta={
          <>
            <span className="flex min-w-0 items-center gap-2.5">
              <HeroAvatar hero={hero} />
              <span className="min-w-0 truncate text-sm font-semibold">
                {hero.npcName}
                {hero.npcLvl ? (
                  <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                    {formatLevel(hero.npcLvl, heroProf)}
                  </span>
                ) : null}
              </span>
            </span>
            <HeroTimerCountdown timer={heroTimer} />
          </>
        }
        actions={
          (canOperateWindow || (manageWindows && heroTimer?.windowId)) && (
            <>
              {manageWindows && heroTimer?.windowId && (
                <ResetWindow
                  key={heroTimer.windowId}
                  windowId={heroTimer.windowId}
                />
              )}
              {canOperateWindow && (
                <Button
                  {...(heroTimer?.windowId
                    ? DETAIL_BAR_CREATE_BUTTON
                    : DETAIL_BAR_BUTTON)}
                  onClick={handleRespawnActionClick}
                >
                  <RespawnActionIcon />
                  {respawnAction.label}
                </Button>
              )}
            </>
          )
        }
      />
    </>
  );
};
