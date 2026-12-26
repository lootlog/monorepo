import { MemberIdentity } from "@/components/common/member-identity";

export function ActivityLogMember({ discordId }: { discordId: string }) {
  return (
    <MemberIdentity
      member={{ discordId }}
      fallback={{ name: discordId }}
      avatarClassName="size-7"
      className="gap-2"
    />
  );
}
