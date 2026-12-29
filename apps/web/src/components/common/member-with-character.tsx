import { formatCharacterLabel } from "@lootlog/domain/profession";
import { cn } from "cn";
import { MemberIdentity } from "@/components/common/member-identity";

type MemberWithCharacterProps = {
  member: { memberId: number; name: string; avatarUrl?: string | null };
  character?: { name: string; lvl: number | null; prof?: string | null } | null;
  className?: string;
  compact?: boolean;
};

export const MemberWithCharacter = ({
  member,
  character,
  className,
  compact,
}: MemberWithCharacterProps) => (
  <span className={cn("flex min-w-0 flex-col leading-tight", className)}>
    <MemberIdentity
      member={{ memberId: member.memberId }}
      fallback={{ name: member.name, avatarUrl: member.avatarUrl }}
      display="name"
      className="self-start"
      nameClassName={
        compact
          ? "text-xs leading-5 whitespace-normal wrap-anywhere"
          : undefined
      }
    />
    {character && (
      <span
        className={cn(
          "text-xs text-muted-foreground",
          compact ? "wrap-anywhere" : "truncate",
        )}
      >
        {formatCharacterLabel(character)}
      </span>
    )}
  </span>
);
