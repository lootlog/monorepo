import { BandSection } from "@lootlog/ui/components/band-section";
import { EmptyState } from "@lootlog/ui/components/empty-state";
import { Skeleton } from "@lootlog/ui/components/skeleton";
import { Inbox } from "lucide-react";
import { useId, type ReactNode } from "react";

type ChartSectionProps = {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  isLoading?: boolean;
  loadingDescription?: boolean;
  emptyMessage?: string;
  emptyScene?: "default" | "map" | "history";
  flush?: boolean;
  children: ReactNode;
};

export const ChartSection = ({
  title,
  description,
  actions,
  isLoading = false,
  loadingDescription = false,
  emptyMessage,
  emptyScene = "default",
  flush = false,
  children,
}: ChartSectionProps) => (
  <BandSection
    id={useId()}
    title={title}
    description={description}
    trailing={actions}
    wide
    tiled={flush}
  >
    {isLoading && loadingDescription && !description && (
      <Skeleton className="h-5 w-3/4 max-w-md" />
    )}
    {isLoading ? (
      <Skeleton aria-busy className="h-64 w-full rounded-lg" />
    ) : emptyMessage ? (
      <EmptyState
        scene={emptyScene}
        icon={Inbox}
        title={emptyMessage}
        compact
        className="min-h-64"
      />
    ) : (
      children
    )}
  </BandSection>
);
