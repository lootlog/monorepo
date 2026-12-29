import { useMemberRefreshInvalidation } from "@/features/guild/settings/members/hooks/use-member-refresh-invalidation";
import { MembersSettingsContent } from "@/features/guild/settings/members/members-settings-content";

export const MembersSettings = () => {
  useMemberRefreshInvalidation();

  return <MembersSettingsContent />;
};
