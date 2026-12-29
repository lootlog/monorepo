import type {
  HeroSightingResponseDto,
  TimerResponseDto,
} from "@lootlog/client/main";
import { Button } from "@lootlog/ui/components/button";
import { SuccessCheckIcon } from "@lootlog/ui/components/success-check-icon";
import {
  isHeroSightingClaimable,
  isHeroSightingArchived,
} from "@lootlog/domain/hero-sightings";
import { useTranslation } from "react-i18next";
import { useGuildPermissions } from "@/hooks/api/use-guild-permissions";
import { useSuccessFlash } from "@/hooks/utils/use-success-flash";
import { canClaimHeroSightings } from "@/lib/hero-sightings-permissions";
import { useHeroSightingClaim } from "./use-hero-sighting-claim";

type HeroSightingClaimButtonProps = {
  className?: string;
  now: number;
  timer: TimerResponseDto | undefined;
  sighting: HeroSightingResponseDto;
};

export const HeroSightingClaimButton = ({
  className,
  now,
  timer,
  sighting,
}: HeroSightingClaimButtonProps) => {
  const { t } = useTranslation();
  const { data: accessPolicy } = useGuildPermissions();

  const { canToggle, isClaimed, isPending, toggle } =
    useHeroSightingClaim(sighting);

  const toggled = useSuccessFlash();

  if (
    !canToggle ||
    sighting.closedAt !== null ||
    (!isClaimed &&
      !isHeroSightingClaimable(
        sighting,
        isHeroSightingArchived(sighting, now, timer),
      )) ||
    !canClaimHeroSightings(accessPolicy)
  )
    return null;

  const hero = sighting.hero.name;

  return (
    <Button
      type="button"
      className={className}
      size="sm"
      variant={isClaimed ? "outline" : "secondary"}
      loading={isPending}
      icon={toggled.shown ? <SuccessCheckIcon /> : undefined}
      aria-label={t(
        isClaimed
          ? "heroSightings.claim.unclaimLabel"
          : "heroSightings.claim.claimLabel",
        { hero },
      )}
      onClick={() => toggle(toggled.flash)}
    >
      {t(
        isClaimed ? "heroSightings.claim.unclaim" : "heroSightings.claim.claim",
      )}
    </Button>
  );
};
