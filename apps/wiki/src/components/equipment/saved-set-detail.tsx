import type { UserEquipmentSetResponseDto } from "@lootlog/client/main";
import { Button } from "@lootlog/ui/components/button";
import { useLoadSavedSet } from "@/hooks/use-load-saved-set";
import { t } from "@/i18n/messages";
import { decodeEquipmentSet } from "@lootlog/domain/equipment-set";
import { savedSetSummary } from "@/lib/saved-set-summary";
import { SavedSetField } from "./saved-set-field";
import { SetPreview } from "./set-preview";

type SavedSetDetailProps = {
  saved: UserEquipmentSetResponseDto;
  onLoad: () => void;
};

export function SavedSetDetail({ saved, onLoad }: SavedSetDetailProps) {
  const load = useLoadSavedSet();
  const stored = decodeEquipmentSet(saved.code);

  return (
    <section aria-label={saved.name} className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <SavedSetField saved={saved} field="name" />
          <p className="truncate text-sm text-muted-foreground">
            {savedSetSummary(stored)}
          </p>
        </div>
        <Button
          type="button"
          aria-label={t("savedSets.loadNamed", { name: saved.name })}
          onClick={() => {
            load(saved);
            onLoad();
          }}
        >
          {t("savedSets.load")}
        </Button>
      </div>
      <SavedSetField saved={saved} field="description" />
      <SetPreview set={stored} />
    </section>
  );
}
