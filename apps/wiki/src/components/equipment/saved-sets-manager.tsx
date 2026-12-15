import { useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronLink } from "@lootlog/ui/components/chevron-link";
import { Spinner } from "@lootlog/ui/components/spinner";
import { EmptyNotice } from "@/components/common/empty-notice";
import { useSavedEquipmentSets } from "@/hooks/use-saved-equipment-sets";
import { t } from "@/i18n/messages";
import { SavedSetDetail } from "./saved-set-detail";
import { SavedSetRow } from "./saved-set-row";
import { SavedSetSaveForm } from "./saved-set-save-form";
import { ErrorNotice } from "@lootlog/ui/components/error-notice";

export function SavedSetsManager({ onClose }: { onClose: () => void }) {
  const { sets, isPending, hasError, limit } = useSavedEquipmentSets();
  const [selectedId, setSelectedId] = useState<string>();
  const rootRef = useRef<HTMLDivElement>(null);
  const selected = sets.find(({ id }) => id === selectedId) ?? sets[0];

  return (
    <div
      ref={rootRef}
      tabIndex={-1}
      className="grid min-h-0 flex-1 overflow-y-auto border-t border-border outline-none [scrollbar-width:thin] md:grid-cols-[20rem_minmax(0,1fr)] md:overflow-hidden"
    >
      <div className="flex min-h-0 flex-col gap-5 p-4 md:overflow-y-auto md:border-r md:border-border md:[scrollbar-width:thin]">
        <SavedSetSaveForm count={sets.length} limit={limit} />
        {isPending ? (
          <Spinner className="mx-auto" />
        ) : hasError ? (
          <ErrorNotice>{t("savedSets.loadFailed")}</ErrorNotice>
        ) : sets.length === 0 ? (
          <EmptyNotice>{t("savedSets.empty")}</EmptyNotice>
        ) : (
          <ul
            aria-label={t("savedSets.title")}
            className="flex flex-col gap-0.5"
          >
            {sets.map((set) => (
              <SavedSetRow
                key={set.id}
                saved={set}
                isSelected={set.id === selected?.id}
                onSelect={() => setSelectedId(set.id)}
                onLoad={onClose}
                onDeleted={() => rootRef.current?.focus()}
              />
            ))}
          </ul>
        )}
        <ChevronLink
          className="mt-auto self-start text-sm"
          render={<Link to="/set/characters" onClick={onClose} />}
        >
          {t("savedSets.manage")}
        </ChevronLink>
      </div>
      <div className="min-h-0 border-t border-border p-4 md:overflow-y-auto md:border-t-0 md:p-5 md:[scrollbar-width:thin]">
        {selected ? (
          <SavedSetDetail key={selected.id} saved={selected} onLoad={onClose} />
        ) : (
          <EmptyNotice>{t("savedSets.previewEmpty")}</EmptyNotice>
        )}
      </div>
    </div>
  );
}
