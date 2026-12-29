import { MemberIdentity } from "@/components/common/member-identity";
import type { EventRanking } from "@/lib/api/event-types";
import { EventMemberKillsProfileLink } from "../shared/event-member-kills-profile-link";

type RankingMemberNameProps = {
  ranking: EventRanking;
  guildId?: string;
  eventId?: string;
  className?: string;
  nameClassName?: string;
};

export const RankingMemberName = ({
  ranking,
  guildId,
  eventId,
  className,
  nameClassName,
}: RankingMemberNameProps) => {
  return (
    <MemberIdentity
      member={{ memberId: ranking.memberId }}
      fallback={{ name: ranking.member.name }}
      display="name"
      profileLinks={
        guildId &&
        eventId && (
          <EventMemberKillsProfileLink
            guildId={guildId}
            eventId={eventId}
            memberId={ranking.memberId}
          />
        )
      }
      className={className}
      nameClassName={nameClassName}
    />
  );
};
