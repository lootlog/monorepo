import type { HeroSpotVisitDto } from "@lootlog/client/main";
import { MemberIdentity } from "@/components/common/member-identity";
import { timestampToDate } from "@/utils/date/parse-timestamp-to-date";

export const HeroSpotVisitDetails = ({
  visit,
}: {
  visit: HeroSpotVisitDto;
}) => {
  const { mapName, x, y, member, visitedAt } = visit;

  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-3 gap-y-1 text-xs leading-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)_11rem]">
      <span className="min-w-0 wrap-anywhere max-xl:col-span-2">
        {mapName}{" "}
        <span className="text-muted-foreground tabular-nums">
          ({x}, {y})
        </span>
      </span>
      <MemberIdentity
        display="name"
        nameClassName="text-xs leading-5 whitespace-normal wrap-anywhere"
        member={{ memberId: member.memberId }}
        fallback={{ name: member.displayName, avatarUrl: member.avatarUrl }}
      />
      <time
        dateTime={visitedAt}
        className="text-right text-muted-foreground tabular-nums"
      >
        {timestampToDate(visitedAt)}
      </time>
    </div>
  );
};
