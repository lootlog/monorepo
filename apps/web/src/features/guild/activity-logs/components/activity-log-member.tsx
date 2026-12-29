import { MemberIdentity } from "@/components/common/member-identity";

export function ActivityLogMember({
  discordId,
  expanded = false,
}: {
  discordId: string;
  expanded?: boolean;
}) {
  return (
    <MemberIdentity
      member={{ discordId }}
      fallback={{ name: discordId }}
      display="name"
      interactive={!expanded}
      className="min-h-6"
      nameClassName={
        expanded
          ? "whitespace-normal wrap-anywhere"
          : "xl:line-clamp-2 xl:whitespace-normal xl:wrap-anywhere xl:leading-tight"
      }
    />
  );
}
