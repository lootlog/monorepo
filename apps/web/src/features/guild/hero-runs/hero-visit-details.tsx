import { useTranslation } from "react-i18next";
import type { HeroSpotVisitDto } from "@lootlog/client/main";
import { MemberIdentity } from "@/components/common/member-identity";
import { timestampToDate } from "@/utils/date/parse-timestamp-to-date";

import { HeroMapName } from "./hero-map-name";

export const HeroVisitDetails = ({
  visit,
}: {
  visit:
    | HeroSpotVisitDto
    | (Pick<HeroSpotVisitDto, "mapName" | "visitedAt"> & {
        member: HeroSpotVisitDto["member"] | undefined;
        spots: readonly (readonly number[])[] | undefined;
      });
}) => {
  const { t } = useTranslation();
  const { mapName, member, visitedAt } = visit;

  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-3 gap-y-1 text-xs leading-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)_11rem]">
      <span className="min-w-0 max-xl:col-span-2">
        <HeroMapName
          name={mapName}
          spots={"spots" in visit ? visit.spots : [[visit.x, visit.y]]}
        />
      </span>
      {member ? (
        <MemberIdentity
          display="name"
          nameClassName="text-xs leading-5 whitespace-normal wrap-anywhere"
          member={{ memberId: member.memberId }}
          fallback={{ name: member.displayName, avatarUrl: member.avatarUrl }}
        />
      ) : (
        <span className="text-muted-foreground">
          {t("heroRuns.unknownVisitor")}
        </span>
      )}
      <time
        dateTime={visitedAt}
        className="text-right text-muted-foreground tabular-nums"
      >
        {timestampToDate(visitedAt)}
      </time>
    </div>
  );
};
