import { CardListSkeleton } from "@lootlog/ui/components/card-list-skeleton";
import { CreateButton } from "@/components/common/create-button";
import { TOOLBAR_BUTTON } from "@/components/common/toolbar-button";
import { EmptyState } from "@lootlog/ui/components/empty-state";
import { ResultsSurface } from "@/components/common/results-surface";
import { KillStatsSearch } from "@/components/common/kill-stats-search";
import { ClearFiltersButton } from "@/components/common/clear-filters-button";
import { ConfirmDialog } from "@lootlog/ui/components/confirm-dialog";
import { Button } from "@lootlog/ui/components/button";
import { AlertCircle, Archive, FileText, SearchX } from "lucide-react";

import { ScrollArea } from "@lootlog/ui/components/scroll-area";

import { GuildDocCreateDialog } from "./components/guild-doc-create-dialog";
import { GuildDocTrashDialog } from "./components/guild-doc-trash-dialog";
import { GuildDocTile } from "./guild-doc-tile";
import { ListTileSkeleton } from "@lootlog/ui/components/list-tile-skeleton";

import { useGuildDocsList } from "./use-guild-docs-list";
import { RetryButton } from "@/components/common/retry-button";

export const GuildDocsListPage = () => {
  const {
    t,
    searchValue,
    setSearchValue,
    documentsQuery,
    limit,
    canWrite,
    setTrashOpen,
    canCreate,
    setCreateOpen,
    hasDocuments,
    hasFilteredDocuments,
    filteredDocuments,
    guildId,
    deleteDocument,
    setDocumentPendingTrash,
    createOpen,
    canManage,
    trashOpen,
    documentPendingTrash,
    moveDocumentToTrash,
    requestTrash,
  } = useGuildDocsList();

  const documentCount = limit && (
    <span
      title={t("docs.list.limit", { max: limit.max, used: limit.used })}
      className="inline-flex shrink-0 items-center gap-1.5 text-sm font-medium tabular-nums text-muted-foreground"
    >
      <FileText className="size-4" aria-hidden="true" />
      <span aria-hidden="true">
        {t("docs.list.limitShort", { max: limit.max, used: limit.used })}
      </span>
      <span className="sr-only">
        {t("docs.list.limit", { max: limit.max, used: limit.used })}
      </span>
    </span>
  );

  const trashButton = canWrite && (
    <Button
      type="button"
      {...TOOLBAR_BUTTON}
      onClick={() => setTrashOpen(true)}
    >
      <Archive className="size-4" aria-hidden="true" />
      {limit && limit.trashed > 0
        ? t("docs.trash.openWithCount", {
            count: limit.trashed,
          })
        : t("docs.trash.open")}
    </Button>
  );

  const createAction = canWrite && limit && (
    <CreateButton
      toolbar
      disabled={!limit.canCreate}
      onClick={() => setCreateOpen(true)}
    >
      {limit.canCreate ? t("docs.list.create") : t("docs.list.limitReached")}
    </CreateButton>
  );

  const renderContent = () => {
    if (documentsQuery.isError) {
      return (
        <div className="p-3">
          <EmptyState
            fill
            icon={AlertCircle}
            title={t("docs.list.loadError")}
            description={t("docs.list.loadErrorDescription")}
            action={
              <RetryButton
                onRetry={() => documentsQuery.refetch()}
                isRetrying={documentsQuery.isFetching}
              />
            }
          />
        </div>
      );
    }

    if (documentsQuery.isLoading) {
      return (
        <CardListSkeleton
          rows={6}
          card={<ListTileSkeleton actions={canWrite ? 1 : 0} />}
        />
      );
    }

    if (!hasDocuments) {
      return (
        <div className="p-3">
          <EmptyState
            fill
            icon={FileText}
            scene="documents"
            title={t("docs.list.emptyTitle")}
            description={t("docs.list.emptyDescription")}
            action={
              canCreate ? (
                <CreateButton onClick={() => setCreateOpen(true)}>
                  {t("docs.list.create")}
                </CreateButton>
              ) : undefined
            }
          />
        </div>
      );
    }

    if (!hasFilteredDocuments) {
      return (
        <div className="p-3">
          <EmptyState
            fill
            scene="search"
            icon={SearchX}
            title={t("docs.list.emptySearchTitle")}
            description={t("docs.list.emptySearchDescription")}
            action={<ClearFiltersButton onClear={() => setSearchValue("")} />}
          />
        </div>
      );
    }

    return (
      <div>
        {filteredDocuments.map((document) => (
          <GuildDocTile
            key={document.id}
            guildId={guildId}
            document={document}
            canWrite={canWrite}
            trashDisabled={deleteDocument.isPending}
            onTrash={() => requestTrash(document)}
          />
        ))}
      </div>
    );
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <h1 className="sr-only">{t("docs.list.title")}</h1>
      <ScrollArea data-under-top-bar className="min-h-0 flex-1">
        <ResultsSurface
          search={
            <KillStatsSearch
              value={searchValue}
              placeholder={t("docs.list.filterPlaceholder")}
              onChange={setSearchValue}
            />
          }
          toolbarMeta={documentCount}
          createAction={createAction}
          filters={trashButton}
          filtersLabel={t("docs.list.filterLabel")}
        >
          {renderContent()}
        </ResultsSurface>
      </ScrollArea>

      <GuildDocCreateDialog
        canCreate={canCreate}
        guildId={guildId}
        open={createOpen}
        onOpenChange={setCreateOpen}
      />
      {canWrite && (
        <GuildDocTrashDialog
          canManage={canManage}
          guildId={guildId}
          open={trashOpen}
          onOpenChange={setTrashOpen}
        />
      )}
      <ConfirmDialog
        open={documentPendingTrash !== null}
        onOpenChange={(open) => {
          if (!open) setDocumentPendingTrash(null);
        }}
        title={t("docs.trash.moveTitle")}
        description={t("docs.trash.moveDescription", {
          title: documentPendingTrash?.title ?? "",
        })}
        confirmButtonLabel={t("docs.trash.move")}
        cancelButtonLabel={t("common.cancel")}
        pending={deleteDocument.isPending}
        onConfirm={async () => {
          if (!documentPendingTrash) return;

          if (!(await moveDocumentToTrash(documentPendingTrash))) {
            throw new Error("The document did not reach the trash.");
          }
        }}
      />
    </div>
  );
};
