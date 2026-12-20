import { MemberAvatar } from "@/components/common/member-avatar";
import type { MemberReferenceResponseDto as GuildMemberReference } from "@lootlog/client/main";

type MemberProfileIdentityProps = {
  member: GuildMemberReference;
  roleColor: string | null;
};

export const MemberProfileIdentity = ({
  member,
  roleColor,
}: MemberProfileIdentityProps) => {
  const displayName = member.displayName ?? member.name;
  const hasServerAvatar = member.avatar?.startsWith("http") ?? false;
  const showsDisplayName = displayName !== member.name;

  return (
    <>
      <p
        className="mt-2.5 text-base leading-snug font-semibold break-words"
        style={roleColor ? { color: roleColor } : undefined}
      >
        {member.name}
      </p>
      <p className="mt-0.5 flex min-w-0 items-center gap-1.5 text-sm text-muted-foreground">
        {hasServerAvatar && (
          <MemberAvatar
            userId={member.userId}
            avatar={member.globalAvatar}
            name={displayName}
            className="size-4"
          />
        )}
        <span className="min-w-0 truncate">
          {showsDisplayName && (
            <span className="text-foreground">{displayName}</span>
          )}
          {showsDisplayName && member.username && " · "}
          {member.username && `@${member.username}`}
        </span>
      </p>
    </>
  );
};
