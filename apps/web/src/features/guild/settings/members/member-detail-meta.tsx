import { MetaItem } from "@/components/common/meta-item";
import { Skeleton } from "@lootlog/ui/components/skeleton";
import { SkeletonLine } from "@lootlog/ui/components/skeleton-line";
import { RefreshCw } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

type MemberDetailMetaProps =
  | { loading: true; children?: never; syncLabel?: never }
  | { loading?: false; children: ReactNode; syncLabel: string };

export const MemberDetailMeta = ({
  loading,
  children,
  syncLabel,
}: MemberDetailMetaProps) => {
  const { t } = useTranslation();

  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1 @max-[26rem]/detail-bar:flex-col @max-[26rem]/detail-bar:items-start">
      {loading ? (
        <span className="flex items-center gap-2">
          <Skeleton className="h-5.5 w-27 rounded-full" />
          <Skeleton className="h-5.5 w-30 rounded-full" />
        </span>
      ) : (
        children
      )}
      <MetaItem icon={RefreshCw} label={t("settings.members.table.discord")}>
        {loading ? <SkeletonLine className="h-3 w-20" /> : syncLabel}
      </MetaItem>
    </div>
  );
};
