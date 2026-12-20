import { Alert, AlertDescription } from "@lootlog/ui/components/alert";
import { Button } from "@lootlog/ui/components/button";
import { Skeleton } from "@lootlog/ui/components/skeleton";
import { useRef, useState } from "react";
import { KeyCreateSheet } from "@/components/key-create-sheet";
import { KeyList } from "@/components/key-list";
import { KeySecretCard } from "@/components/key-secret-card";
import { useKeyManagerData } from "@/components/use-key-manager-data";
import { portalText as t } from "@/lib/translations";

export function KeyManager({ userId }: { userId: string }) {
  const {
    isLoaded,
    hasLoadFailed,
    refreshState,
    keys,
    observedAt,
    organizations,
    keyLimitReached,
    refresh,
    retryFailed,
  } = useKeyManagerData(userId);

  const [secret, setSecret] = useState<string | null>(null);
  const createTrigger = useRef<HTMLButtonElement>(null);
  const secretHeading = useRef<HTMLHeadingElement>(null);

  return (
    <div className="flex flex-col gap-8">
      {secret && (
        <KeySecretCard
          secret={secret}
          headingRef={secretHeading}
          onDismiss={() => {
            setSecret(null);
            requestAnimationFrame(() => createTrigger.current?.focus());
          }}
        />
      )}
      {!isLoaded && !hasLoadFailed && (
        <div role="status" className="flex flex-col gap-4">
          <span className="sr-only">{t.loading}</span>
          <Skeleton className="h-10 w-full rounded-lg" />
          <Skeleton className="h-48 w-full rounded-xl" />
        </div>
      )}
      {hasLoadFailed && (
        <Alert variant="destructive">
          <AlertDescription>{t.error}</AlertDescription>
          <Button
            variant="outline"
            className="mt-3 w-fit"
            onClick={retryFailed}
          >
            {t.retry}
          </Button>
        </Alert>
      )}
      {isLoaded && (
        <div className="flex min-w-0 flex-col gap-6">
          <KeyCreateSheet
            organizations={organizations}
            disabled={
              secret !== null || keyLimitReached || refreshState !== "ready"
            }
            keyLimitReached={keyLimitReached}
            triggerRef={createTrigger}
            finalFocus={() => secretHeading.current ?? createTrigger.current}
            onCreated={async (createdSecret) => {
              setSecret(createdSecret);
              await refresh();
            }}
          />
          <KeyList
            keys={keys}
            organizations={organizations}
            observedAt={observedAt}
            refreshState={refreshState}
            onRefresh={refresh}
          />
        </div>
      )}
    </div>
  );
}
