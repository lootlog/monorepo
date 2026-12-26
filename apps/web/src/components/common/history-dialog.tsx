import { Button } from "@lootlog/ui/components/button";
import { Dialog, DialogContent } from "@lootlog/ui/components/dialog";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@lootlog/ui/components/drawer";
import { ScrollArea } from "@lootlog/ui/components/scroll-area";
import { useIsMobile } from "@lootlog/ui/hooks/use-mobile";
import { EmptyState } from "@lootlog/ui/components/empty-state";
import { LoadingSlot } from "@/components/common/loading-slot";
import { RetryButton } from "@/components/common/retry-button";
import { AlertCircle, History, X } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { IconDialogHeader } from "@/components/common/icon-dialog-header";

type HistoryDialogProps = {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  description: ReactNode;
  query: {
    isPending: boolean;
    isError: boolean;
    isFetching: boolean;
    refetch: () => void;
  };
  errorTitle: string;
  emptyTitle: string;
  children: ReactNode;
};

export const HistoryDialog = ({
  open,
  onClose,
  title,
  description,
  query,
  errorTitle,
  emptyTitle,
  children,
}: HistoryDialogProps) => {
  const { t } = useTranslation();
  const isMobile = useIsMobile();

  const body = (
    <ScrollArea className="min-h-0 flex-1" orientation="vertical">
      {query.isError ? (
        <EmptyState
          fill
          icon={AlertCircle}
          title={errorTitle}
          action={
            <RetryButton
              onRetry={() => query.refetch()}
              isRetrying={query.isFetching}
            />
          }
        />
      ) : query.isPending ? (
        <div className="flex items-center justify-center py-16">
          <LoadingSlot size="small" />
        </div>
      ) : (
        (children ?? (
          <EmptyState fill scene="history" icon={History} title={emptyTitle} />
        ))
      )}
    </ScrollArea>
  );

  if (isMobile) {
    return (
      <Drawer
        resizable
        open={open}
        onOpenChange={(nextOpen) => !nextOpen && onClose()}
      >
        <DrawerContent className="flex h-[92dvh] max-h-[92dvh] flex-col overflow-hidden p-0">
          <DrawerHeader className="flex-row items-center gap-3 border-b group-data-[swipe-axis=y]/drawer-popup:text-left">
            <span className="shrink-0 rounded-lg bg-primary/10 p-2">
              <History aria-hidden="true" className="size-4 text-primary" />
            </span>
            <div className="min-w-0 flex-1">
              <DrawerTitle>{title}</DrawerTitle>
              <DrawerDescription className="mt-0.5 text-xs">
                {description}
              </DrawerDescription>
            </div>
            <DrawerClose
              render={
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={t("common.close")}
                />
              }
            >
              <X />
            </DrawerClose>
          </DrawerHeader>
          {body}
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <Dialog open={open} onOpenChange={(nextOpen) => !nextOpen && onClose()}>
      <DialogContent className="flex h-[min(85dvh,48rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl">
        <IconDialogHeader
          icon={History}
          title={title}
          description={description}
        />
        {body}
      </DialogContent>
    </Dialog>
  );
};
