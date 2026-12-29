import { HERO_FACT_CLASS } from "./hero-sighting-layout";
import type { HeroSightingResponseDto } from "@lootlog/client/main";
import { useTranslation } from "react-i18next";
import { MemberIdentity } from "@/components/common/member-identity";

type HeroSightingClaimsProps = {
  sighting: HeroSightingResponseDto;
};

export const HeroSightingClaims = ({ sighting }: HeroSightingClaimsProps) => {
  const { t } = useTranslation();

  if (sighting.claims.length === 0 && sighting.state === "ROAMING") return null;

  if (sighting.claims.length === 0) {
    return (
      <span className="flex min-h-7 items-center text-xs text-muted-foreground">
        {t("heroSightings.noClaims")}
      </span>
    );
  }

  return (
    <div className={HERO_FACT_CLASS}>
      <span aria-hidden="true" className="text-xs text-muted-foreground">
        {t("heroSightings.claims")}
      </span>
      <ul
        aria-label={t("heroSightings.claims")}
        className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1"
      >
        {sighting.claims.map((claim) => {
          const isDetector =
            claim.member.memberId === sighting.detectedBy.memberId;

          return (
            <li
              key={claim.member.memberId}
              className="flex min-w-0"
              title={claim.character?.name}
            >
              <MemberIdentity
                member={{ memberId: claim.member.memberId }}
                fallback={{
                  name: claim.member.displayName,
                  avatarUrl: claim.member.avatarUrl,
                }}
                display="name"
                nameClassName="text-xs leading-5 whitespace-normal wrap-anywhere"
              />
              {isDetector && (
                <span className="sr-only">
                  {t("heroSightings.detectorClaim")}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
};
