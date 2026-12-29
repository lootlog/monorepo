import { useMemberRefreshInvalidation } from "@/features/guild/settings/members/hooks/use-member-refresh-invalidation";
import { MemberSettingsDetailPageContent } from "./member-settings-detail-page-content";

export const MemberSettingsDetailPage = () => {
  useMemberRefreshInvalidation();

  return <MemberSettingsDetailPageContent />;
};
