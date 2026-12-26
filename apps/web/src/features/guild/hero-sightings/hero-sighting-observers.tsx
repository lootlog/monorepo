import type { HeroSightingResponseDto } from "@lootlog/client/main";
import { useTranslation } from "react-i18next";
import { MemberWithCharacter } from "@/components/common/member-with-character";
import { cn } from "cn";

export function HeroSightingObservers({
  sighting,
  className,
}: {
  sighting: HeroSightingResponseDto;
  className?: string;
}) {
  const { t } = useTranslation();
  const { detectedBy, lastSeenBy } = sighting;

  const observers = [
    {
      label: t(
        sighting.manual
          ? "heroSightings.addedByHand"
          : "heroSightings.detectedBy",
      ),
      actor: detectedBy,
      character: sighting.detectorCharacter,
    },
  ];

  if (lastSeenBy.memberId !== detectedBy.memberId) {
    observers.push({
      label: t("heroSightings.history.lastSeenBy"),
      actor: lastSeenBy,
      character: null,
    });
  }

  return (
    <dl
      className={cn(
        "grid min-w-0 grid-cols-[5.5rem_minmax(0,1fr)] items-baseline gap-x-3 gap-y-0.5 text-xs",
        className,
      )}
    >
      {observers.map(({ label, actor, character }) => (
        <div
          key={actor.memberId}
          className="col-span-2 grid grid-cols-subgrid items-baseline"
        >
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="min-w-0">
            <MemberWithCharacter
              member={{
                memberId: actor.memberId,
                name: actor.displayName,
                avatarUrl: actor.avatarUrl,
              }}
              character={character}
              compact
            />
          </dd>
        </div>
      ))}
    </dl>
  );
}
