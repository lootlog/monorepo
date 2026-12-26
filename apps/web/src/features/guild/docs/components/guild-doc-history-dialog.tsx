import { SectionCardHeader } from "@lootlog/ui/components/section-card-header";
import { useState } from "react";
import { CircleAlert, FileClock } from "lucide-react";
import { Badge } from "@lootlog/ui/components/badge";
import { Dialog, DialogContent } from "@lootlog/ui/components/dialog";
import { ScrollArea } from "@lootlog/ui/components/scroll-area";
import { Skeleton } from "@lootlog/ui/components/skeleton";
import {
  useGetGuildDocumentHistory,
  useGetGuildDocumentHistorySnapshot,
} from "@lootlog/client/main";

import { EmptyState } from "@lootlog/ui/components/empty-state";
import { IconDialogHeader } from "@/components/common/icon-dialog-header";
import { GuildDocHistorySnapshot } from "./guild-doc-history-snapshot";
import { GuildDocHistoryVersionButton } from "./guild-doc-history-version-button";
import { useTranslation } from "react-i18next";
import { RetryButton } from "@/components/common/retry-button";

type GuildDocHistoryDialogProps = {
  docId: string;
  guildId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export const GuildDocHistoryDialog = ({
  docId,
  guildId,
  open,
  onOpenChange,
}: GuildDocHistoryDialogProps) => {
  const { t } = useTranslation();

  const [selectedHistoryId, setSelectedHistoryId] = useState<string | null>(
    null,
  );

  const historyQuery = useGetGuildDocumentHistory(
    { guildId, docId },
    {
      query: {
        enabled: open,
      },
    },
  );

  const historyItems = historyQuery.data?.items ?? [];

  const firstHistoryId = historyItems[0]?.id;

  if (!open && selectedHistoryId !== null) {
    setSelectedHistoryId(null);
  } else if (open && !selectedHistoryId && firstHistoryId) {
    setSelectedHistoryId(firstHistoryId);
  }

  const snapshotQuery = useGetGuildDocumentHistorySnapshot(
    {
      guildId,
      docId,
      historyId: selectedHistoryId ?? "",
    },
    {
      query: {
        enabled: open && Boolean(selectedHistoryId),
      },
    },
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        aria-describedby={undefined}
        className="flex h-[calc(100vh-2rem)] max-h-[calc(100vh-2rem)] w-[calc(100vw-2rem)] max-w-none flex-col gap-0 overflow-hidden p-0 sm:max-w-none lg:h-[min(92vh,860px)] lg:max-h-[min(92vh,860px)] xl:w-[1200px]"
      >
        <IconDialogHeader icon={FileClock} title={t("docs.history.title")} />

        <div className="grid min-h-0 flex-1 grid-rows-[220px_minmax(0,1fr)] lg:grid-cols-[220px_minmax(0,1fr)] lg:grid-rows-1">
          <aside className="flex min-h-0 flex-col border-b border-border/70 bg-card/25 lg:border-b-0 lg:border-r">
            <SectionCardHeader
              title={t("docs.history.versions")}
              actions={
                <Badge variant="secondary" size="sm">
                  {historyItems.length}
                </Badge>
              }
              className="shrink-0"
            />
            <ScrollArea className="min-h-0 flex-1">
              <div className="flex flex-col gap-1 p-2">
                {historyQuery.isLoading ? (
                  Array.from({ length: 5 }).map((_, index) => (
                    <Skeleton key={index} className="h-12 w-full rounded-md" />
                  ))
                ) : historyQuery.isError ? (
                  <EmptyState
                    compact
                    icon={CircleAlert}
                    title={t("docs.history.loadError")}
                    action={
                      <RetryButton
                        onRetry={() => historyQuery.refetch()}
                        isRetrying={historyQuery.isFetching}
                      />
                    }
                  />
                ) : historyItems.length === 0 ? (
                  <EmptyState
                    compact
                    scene="history"
                    icon={FileClock}
                    title={t("docs.history.empty")}
                  />
                ) : (
                  historyItems.map((history) => (
                    <GuildDocHistoryVersionButton
                      key={history.id}
                      history={history}
                      isSelected={history.id === selectedHistoryId}
                      onSelect={() => setSelectedHistoryId(history.id)}
                    />
                  ))
                )}
              </div>
            </ScrollArea>
          </aside>

          <section className="flex min-h-0 flex-col bg-background">
            <GuildDocHistorySnapshot
              snapshot={snapshotQuery.data}
              isLoading={snapshotQuery.isLoading}
            />
          </section>
        </div>
      </DialogContent>
    </Dialog>
  );
};
