import { SectionCardHeader } from "@lootlog/ui/components/section-card-header";
import { useState } from "react";
import { FileClock } from "lucide-react";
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
import { QueryErrorNotice } from "@/components/common/query-error-notice";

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

  const [requestedHistoryId, setRequestedHistoryId] = useState<string | null>(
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

  const selectedHistoryId =
    historyItems.find((item) => item.id === requestedHistoryId)?.id ??
    historyItems[0]?.id;

  if (!open && requestedHistoryId !== null) setRequestedHistoryId(null);

  const snapshotQuery = useGetGuildDocumentHistorySnapshot(
    {
      guildId,
      docId,
      historyId: selectedHistoryId ?? "",
    },
    {
      query: {
        enabled: open && !historyQuery.isError && Boolean(selectedHistoryId),
      },
    },
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        aria-describedby={undefined}
        className="flex h-[calc(100dvh-2rem)] max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] max-w-none flex-col gap-0 overflow-hidden p-0 sm:max-w-none lg:h-[min(92dvh,860px)] lg:max-h-[min(92dvh,860px)] xl:w-[1200px]"
      >
        <IconDialogHeader icon={FileClock} title={t("docs.history.title")} />

        {historyQuery.isError ? (
          <QueryErrorNotice
            message={t("docs.history.loadError")}
            onRetry={() => void historyQuery.refetch()}
            isRetrying={historyQuery.isFetching}
            className="flex-1 content-center overflow-y-auto"
          />
        ) : !historyQuery.isPending && historyItems.length === 0 ? (
          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
            <EmptyState
              scene="history"
              icon={FileClock}
              title={t("docs.history.empty")}
            />
          </div>
        ) : (
          <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] grid-rows-[min(12rem,30dvh)_minmax(0,1fr)] lg:grid-cols-[17rem_minmax(0,1fr)] lg:grid-rows-1">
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
                  {historyQuery.isLoading
                    ? Array.from({ length: 5 }).map((_, index) => (
                        <Skeleton
                          key={index}
                          className="h-12 w-full rounded-md"
                        />
                      ))
                    : historyItems.map((history) => (
                        <GuildDocHistoryVersionButton
                          key={history.id}
                          history={history}
                          isSelected={history.id === selectedHistoryId}
                          onSelect={() => setRequestedHistoryId(history.id)}
                        />
                      ))}
                </div>
              </ScrollArea>
            </aside>

            <section className="flex min-h-0 flex-col bg-background">
              {snapshotQuery.isError ? (
                <QueryErrorNotice
                  message={t("docs.history.snapshotLoadError")}
                  onRetry={() => void snapshotQuery.refetch()}
                  isRetrying={snapshotQuery.isFetching}
                  className="flex-1 content-center overflow-y-auto"
                />
              ) : (
                <GuildDocHistorySnapshot snapshot={snapshotQuery.data} />
              )}
            </section>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};
